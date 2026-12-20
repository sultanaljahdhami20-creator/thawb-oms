# Order cancellations

Open an order and choose **Actions → Cancel order**, or use quick details. Administrators can cancel. Staff need the advanced **Cancel orders and confirm refunds** permission. Users with order or accounts access can view the cancellation register. Search by order number, phone, name, reason, operator or refund reference. Dates use Oman time.

The portal records a completed refund. Check the latest payments and send the exact paid amount through the original payment channel before confirming. Use a reference for every non-cash refund. A zero-payment order needs only a reason and confirmation. If saving times out, reload the register and check the original transfer before retrying. Never repeat the transfer to retry the save.

The database locks the order and checks its paid amount against the payment ledger. Mismatches and open, approved or paid compensation block cancellation. Reconcile these records with the operator responsible. Preserve historical compensation payments. Do not change their status just to bypass the check.

Cancelled orders keep their number, status at cancellation, customer, history and payments. They leave the active queues, sales, collections, receivables and estimated delivery and supplier costs. The refund amount is informational and is not deducted again from profit. Review actual production or shipping charges separately. Existing expenses and supplier payments remain. Previously saved financial reports are unchanged. A customer receipt omits the reason, operator and original payment history.

## Rollout

1. Review the legacy permission model before production use. The existing anonymous client reads staff and settings. The actor ID, role and optional PIN checks do not establish verified staff identity. Move identity and authorization to a trusted server or Supabase Auth with scoped RLS for tamper-resistant attribution.
2. Apply the order cancellations migration after the existing atomic payments migration. Deploy the matching portal build and refresh open clients before recording cancellations. Older clients count archived orders as active. Keep the database column and guards if rolling forward with a fix.
3. Run the Node tests, ESLint and production build. The SQL regression script targets an isolated fixture database with the portal tables and the two migrations, never a live project. Use synthetic transactions to check deposit, full payment, zero payment, repeated requests and the printable receipt.
