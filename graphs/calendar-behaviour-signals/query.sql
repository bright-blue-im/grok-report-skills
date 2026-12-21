-- AskBrightBlue parameterized query: Daily Units for Calendar & Weather Signals
-- Parameters: :start_ts, :end_ts, :vendor_id
SELECT
  DATE_TRUNC('day', o."createdAt")::date AS sales_day,
  SUM(oe.quantity) AS units,
  ROUND(SUM(oe."salePriceWithoutVat" * (1 + COALESCE(oe."vatRatePct", 0) / 100.0))::numeric, 2) AS gross_incl_vat
FROM orderentries oe
JOIN orders o ON o.id = oe."orderId"
WHERE o."vendorId" = :vendor_id
  AND oe."vendorId" = :vendor_id
  AND o."createdAt" >= :start_ts AND o."createdAt" < :end_ts
  AND oe."createdAt" >= :start_ts AND oe."createdAt" < :end_ts
  AND oe.status = 'ACTIVE'
  AND (oe."refundStatus" IS NULL OR oe."refundStatus" <> 'REFUNDED')
GROUP BY 1
ORDER BY 1 ASC;
