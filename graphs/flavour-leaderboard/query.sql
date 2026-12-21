-- AskBrightBlue parameterized query: Flavour Leaderboard (by quarter)
-- Parameters: :start_ts, :end_ts, :currency_code, :vendor_id
-- Follow ask-brightblue rules: explicit time filter, scoped vendor/venue predicate, no internal IDs in output.
SELECT
  DATE_TRUNC('quarter', oe."createdAt")::date AS period_start,
  CASE
    WHEN oe."productName" ILIKE '%orange%' OR oe."productName" ILIKE '%fanta%' THEN 'Orange'
    WHEN oe."productName" ILIKE '%cola%' OR oe."productName" ILIKE '%coke%' OR oe."productName" ILIKE '%pepsi%' THEN 'Cola'
    WHEN oe."productName" ILIKE '%raspberry%' THEN 'Raspberry'
    WHEN oe."productName" ILIKE '%mango%' OR oe."productName" ILIKE '%tropical%' THEN 'Tropical Mango'
    WHEN oe."productName" ILIKE '%berry%' OR oe."productName" ILIKE '%summer fruit%' THEN 'Summer Berry'
    WHEN oe."productName" ILIKE '%lemon%' OR oe."productName" ILIKE '%lime%' OR oe."productName" ILIKE '%citrus%' THEN 'Citrus & Lime'
    WHEN oe."productName" ILIKE '%peach%' THEN 'White Peach'
    ELSE 'Other Flavoured'
  END AS flavour,
  SUM(oe.quantity) AS units,
  ROUND(SUM(oe."salePriceWithoutVat" * (1 + COALESCE(oe."vatRatePct", 0) / 100.0))::numeric, 2) AS gross_incl_vat
FROM orderentries oe
JOIN orders o ON o.id = oe."orderId"
WHERE o."vendorId" = :vendor_id
  AND oe."vendorId" = :vendor_id
  AND o."currencyCode" = :currency_code
  AND o."createdAt" >= :start_ts AND o."createdAt" < :end_ts
  AND oe."createdAt" >= :start_ts AND oe."createdAt" < :end_ts
  AND oe.status = 'ACTIVE'
  AND (oe."refundStatus" IS NULL OR oe."refundStatus" <> 'REFUNDED')
GROUP BY 1, 2
ORDER BY 1 ASC, 3 DESC;
