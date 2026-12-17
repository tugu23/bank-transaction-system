ALTER TABLE users
  ADD COLUMN full_name VARCHAR(100) NOT NULL DEFAULT '',
  ADD COLUMN phone VARCHAR(20) NULL,
  ADD COLUMN role ENUM('admin', 'customer') NOT NULL DEFAULT 'customer',
  ADD UNIQUE KEY uq_users_phone (phone);

UPDATE users
SET
  full_name = CASE username
    WHEN 'testuser' THEN 'Тест хэрэглэгч'
    WHEN 'enkhjin' THEN 'Энхжин Бат'
    WHEN 'temuulen' THEN 'Тэмүүлэн Болд'
    WHEN 'saruul' THEN 'Саруул Эрдэнэ'
    WHEN 'bold' THEN 'Болд Дорж'
    ELSE username
  END,
  phone = CASE username
    WHEN 'testuser' THEN '+97699110001'
    WHEN 'enkhjin' THEN '+97699110002'
    WHEN 'temuulen' THEN '+97699110003'
    WHEN 'saruul' THEN '+97699110004'
    WHEN 'bold' THEN '+97699110005'
    ELSE NULL
  END,
  role = CASE
    WHEN username = 'testuser' THEN 'admin'
    ELSE 'customer'
  END
WHERE id > 0;
