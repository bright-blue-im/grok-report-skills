-- AskBrightBlue parameterized query: UK 3D Sales Flythrough (units by city + venue segment, plus period timeline)
-- Parameters: :period_start_ts, :period_end_ts, :vendor_id
-- Result set 1 -> cities[] (aggregate to one row per city; use the average machine address lat/lon rounded to 2 decimals)
SELECT
  v.city,
  ROUND(AVG(NULLIF(a.latitude, '')::numeric), 2)  AS lat,
  ROUND(AVG(NULLIF(a.longitude, '')::numeric), 2) AS lon,
  CASE
    WHEN v.name ILIKE '%gym%' OR v.name ILIKE '%fitness%' THEN 'gyms'
    WHEN v.name ILIKE '%airport%' OR v.name ILIKE '%terminal%' THEN 'airports'
    ELSE 'campuses'
  END AS segment,
  COUNT(DISTINCT v.id) AS venues,
  SUM(oe.quantity) AS units,
  ROUND(SUM(oe."salePriceWithoutVat" * (1 + COALESCE(oe."vatRatePct", 0) / 100.0))::numeric, 2) AS gross_gbp
FROM orderentries oe
JOIN orders o ON o.id = oe."orderId"
JOIN "vendingMachines" vm ON vm.id::text = o."vendingMachineId"
JOIN venues v ON v.id = vm."venueId"
LEFT JOIN addresses a ON a.id = vm."addressId"
WHERE o."vendorId" = :vendor_id
  AND oe."vendorId" = :vendor_id
  AND o."currencyCode" = 'GBP'
  AND o."createdAt" >= :period_start_ts AND o."createdAt" < :period_end_ts
  AND oe."createdAt" >= :period_start_ts AND oe."createdAt" < :period_end_ts
  AND oe.status = 'ACTIVE'
  AND (oe."refundStatus" IS NULL OR oe."refundStatus" <> 'REFUNDED')
GROUP BY 1, 4
ORDER BY 6 DESC;

-- Result set 2 -> timeline[] (gross sales per day across the same period, GBP only)
SELECT
  (o."createdAt" AT TIME ZONE 'Europe/London')::date AS day,
  ROUND(SUM(oe."salePriceWithoutVat" * (1 + COALESCE(oe."vatRatePct", 0) / 100.0))::numeric, 2) AS gross_gbp
FROM orderentries oe
JOIN orders o ON o.id = oe."orderId"
WHERE o."vendorId" = :vendor_id
  AND oe."vendorId" = :vendor_id
  AND o."currencyCode" = 'GBP'
  AND o."createdAt" >= :period_start_ts AND o."createdAt" < :period_end_ts
  AND oe."createdAt" >= :period_start_ts AND oe."createdAt" < :period_end_ts
  AND oe.status = 'ACTIVE'
  AND (oe."refundStatus" IS NULL OR oe."refundStatus" <> 'REFUNDED')
GROUP BY 1
ORDER BY 1 ASC;
