-- AskBrightBlue parameterized query: Shopper Session Funnel
-- Parameters: :start_ts, :end_ts, :vendor_id
SELECT
  f."eventType" AS stage,
  SUM(f."sessionCount") AS sessions
FROM "brandPerfFunnelDaily" f
WHERE f.day >= :start_ts::date AND f.day <= :end_ts::date
  AND f."vendingMachineId" IN (
    SELECT vm.id::text FROM "vendingMachines" vm WHERE vm."vendorId" = :vendor_id
  )
GROUP BY 1
ORDER BY 2 DESC;
