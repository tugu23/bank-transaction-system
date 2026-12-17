ALTER TABLE transactions
  ADD COLUMN receiver_amount DECIMAL(18,2) NULL AFTER amount,
  ADD COLUMN receiver_currency_id INT NULL AFTER currency_id,
  ADD COLUMN exchange_rate DECIMAL(18,8) NULL AFTER receiver_currency_id,
  ADD COLUMN exchange_rate_date DATE NULL AFTER exchange_rate,
  ADD KEY idx_transactions_created_at (created_at),
  ADD CONSTRAINT fk_transactions_receiver_currency
    FOREIGN KEY (receiver_currency_id) REFERENCES currencies(id),
  ADD CONSTRAINT chk_transactions_positive_amount
    CHECK (amount > 0),
  ADD CONSTRAINT chk_transactions_distinct_accounts
    CHECK (sender_account_id <> receiver_account_id),
  ADD CONSTRAINT chk_transactions_positive_receiver_amount
    CHECK (receiver_amount IS NULL OR receiver_amount > 0),
  ADD CONSTRAINT chk_transactions_positive_exchange_rate
    CHECK (exchange_rate IS NULL OR exchange_rate > 0);

UPDATE transactions t
INNER JOIN accounts sender ON sender.id = t.sender_account_id
INNER JOIN accounts receiver ON receiver.id = t.receiver_account_id
SET
  t.receiver_amount = t.amount,
  t.receiver_currency_id = receiver.currency_id,
  t.exchange_rate = 1.00000000,
  t.exchange_rate_date = DATE(COALESCE(t.created_at, CURRENT_TIMESTAMP))
WHERE
  t.receiver_amount IS NULL
  AND sender.currency_id = receiver.currency_id
  AND t.currency_id = sender.currency_id;

SELECT
  COUNT(*) AS legacy_transactions_without_conversion_details
FROM transactions
WHERE receiver_amount IS NULL;
