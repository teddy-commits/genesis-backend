CREATE VIEW user_farms_summary AS
SELECT 
    u.id AS user_id,
    u.username,
    f.id AS farm_id,
    f.name AS farm_name,
    f.city,
    f.country,
    ui.amount AS invested_amount,
    ui.daily_earning AS daily_earning_amount,
    ui.daily_roi_percentage,
    ui.invested_at,
    ui.expires_at,
    ui.total_earned,
    DATEDIFF(ui.expires_at, CURDATE()) AS days_remaining,
    CASE 
        WHEN ui.expires_at < CURDATE() THEN 'Matured'
        WHEN ui.status = 'active' THEN 'Active'
        ELSE 'Inactive'
    END AS investment_status
FROM users u
JOIN user_investments ui ON u.id = ui.user_id
JOIN farms f ON ui.farm_id = f.id
WHERE ui.status = 'active'
ORDER BY u.id, ui.invested_at DESC;
