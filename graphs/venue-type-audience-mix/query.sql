-- AskBrightBlue parameterized query: Venue-Type Audience Mix (weekly)
-- Parameters: :start_ts, :end_ts, :vendor_id
SELECT
  DATE_TRUNC('week', o."createdAt")::date AS week_start,
  CASE
    WHEN v.name ILIKE '%gym%' OR v.name ILIKE '%fitness%' THEN 'Gyms'
    WHEN v.name ILIKE '%airport%' OR v.name ILIKE '%terminal%' THEN 'Airports'
    WHEN v.name ILIKE '%univ%' OR v.name ILIKE '%campus%' OR v.name ILIKE '%college%' THEN 'Campuses'
    ELSE 'Other'
  END AS venue_segment,
  SUM(oe.quantity) AS units
FROM orderentries oe
JOIN orders o ON o.id = oe."orderId"
JOIN "vendingMachines" vm ON vm.id::text = o."vendingMachineId"
JOIN venues v ON v.id = vm."venueId"
WHERE o."vendorId" = :vendor_id
  AND oe."vendorId" = :vendor_id
  AND o."createdAt" >= :start_ts AND o."createdAt" < :end_ts
  AND oe."createdAt" >= :start_ts AND oe."createdAt" < :end_ts
  AND oe.status = 'ACTIVE'
  AND (oe."refundStatus" IS NULL OR oe."refundStatus" <> 'REFUNDED')
GROUP BY 1, 2
ORDER BY 1 ASC, 2 ASC;
