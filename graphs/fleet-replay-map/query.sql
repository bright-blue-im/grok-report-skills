-- AskBrightBlue parameterized query: UK Fleet Replay (hourly by city & venue segment)
-- Parameters: :day_start_ts, :day_end_ts, :vendor_id
SELECT
  EXTRACT(HOUR FROM o."createdAt" AT TIME ZONE 'Europe/London')::int AS local_hour,
  v.city,
  CASE
    WHEN v.name ILIKE '%gym%' OR v.name ILIKE '%fitness%' THEN 'gyms'
    WHEN v.name ILIKE '%airport%' OR v.name ILIKE '%terminal%' THEN 'airports'
    ELSE 'other'
  END AS segment,
  COUNT(DISTINCT o.id) AS orders,
  SUM(oe.quantity) AS units,
  ROUND(SUM(oe."salePriceWithoutVat" * (1 + COALESCE(oe."vatRatePct", 0) / 100.0))::numeric, 2) AS gross_gbp
FROM orderentries oe
JOIN orders o ON o.id = oe."orderId"
JOIN "vendingMachines" vm ON vm.id::text = o."vendingMachineId"
JOIN venues v ON v.id = vm."venueId"
WHERE o."vendorId" = :vendor_id
  AND oe."vendorId" = :vendor_id
  AND o."currencyCode" = 'GBP'
  AND o."createdAt" >= :day_start_ts AND o."createdAt" < :day_end_ts
  AND oe."createdAt" >= :day_start_ts AND oe."createdAt" < :day_end_ts
  AND oe.status = 'ACTIVE'
  AND (oe."refundStatus" IS NULL OR oe."refundStatus" <> 'REFUNDED')
GROUP BY 1, 2, 3
ORDER BY 1 ASC, 6 DESC;
