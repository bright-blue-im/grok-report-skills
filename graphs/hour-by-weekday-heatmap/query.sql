-- AskBrightBlue parameterized query: Hour x Weekday Demand Heatmap
-- Parameters: :start_ts, :end_ts, :vendor_id
SELECT
  EXTRACT(ISODOW FROM o."createdAt" AT TIME ZONE 'Europe/London')::int AS iso_dow,
  EXTRACT(HOUR FROM o."createdAt" AT TIME ZONE 'Europe/London')::int AS local_hour,
  SUM(oe.quantity) AS units
FROM orderentries oe
JOIN orders o ON o.id = oe."orderId"
WHERE o."vendorId" = :vendor_id
  AND oe."vendorId" = :vendor_id
  AND o."createdAt" >= :start_ts AND o."createdAt" < :end_ts
  AND oe."createdAt" >= :start_ts AND oe."createdAt" < :end_ts
  AND oe.status = 'ACTIVE'
  AND (oe."refundStatus" IS NULL OR oe."refundStatus" <> 'REFUNDED')
GROUP BY 1, 2
ORDER BY 1 ASC, 2 ASC;
