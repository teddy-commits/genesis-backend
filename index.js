const express = require('express');
const pool = require('./db'); 
const dotenv = require('dotenv');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Test database connection and start server
async function startServer() {
  try {
    // Test database connection7
    console.log('🔄 Testing database connection...');
    const connection = await pool.getConnection();
    console.log('✅ Database connected successfully!');
    
    // Test query to verify everything works
    const [result] = await connection.query('SELECT 1 as test');
    console.log('✅ Database query test passed!');
    
    connection.release();
    
    // Start the server
    app.listen(PORT, () => {
      console.log(`🚀 Server is running on port ${PORT}`);
      console.log(`📡 Server URL: http://localhost:${PORT}`);
    });
    
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    console.error('Please check your database configuration in .env file');
    process.exit(1);
  }
}

// Basic routes for testing

// Home route
app.get('/', (req, res) => {
  res.json({
    message: 'Welcome to Investment Platform API',
    status: 'Server is running',
    endpoints: {
      health: '/health',
      dbTest: '/db-test',
      users: '/api/users',
      farms: '/api/farms'
    }
  });
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date(),
    uptime: process.uptime()
  });
});

// Database test endpoint
app.get('/db-test', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT NOW() as current_time, DATABASE() as database_name');
    res.json({
      success: true,
      message: 'Database connection successful',
      data: rows[0]
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Database connection failed',
      error: error.message
    });
  }
});

// Test users endpoint (basic)
app.get('/api/users', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT id, username, email, full_name, created_at FROM users LIMIT 10');
    res.json({
      success: true,
      count: rows.length,
      users: rows
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching users',
      error: error.message
    });
  }
});

// Test farms endpoint
app.get('/api/farms', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM farms WHERE is_active = 1');
    res.json({
      success: true,
      count: rows.length,
      farms: rows
    });
  } catch (error) {
    // If table doesn't exist yet, show friendly message
    if (error.code === 'ER_NO_SUCH_TABLE') {
      res.json({
        success: false,
        message: 'Farms table not created yet. Please run the database migrations.',
        error: error.message
      });
    } else {
      res.status(500).json({
        success: false,
        message: 'Error fetching farms',
        error: error.message
      });
    }
  }
});

// Get user wallet endpoint
app.get('/api/users/:userId/wallet', async (req, res) => {
  const { userId } = req.params;
  
  try {
    const [rows] = await pool.query(
      'SELECT * FROM wallet WHERE user_id = ?',
      [userId]
    );
    
    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Wallet not found for this user'
      });
    }
    
    res.json({
      success: true,
      wallet: rows[0]
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching wallet',
      error: error.message
    });
  }
});

// Get user farms investment summary
app.get('/api/users/:userId/farms-summary', async (req, res) => {
  const { userId } = req.params;
  
  try {
    const [rows] = await pool.query(
      `SELECT 
        f.name as farm_name,
        f.city,
        f.country,
        ui.amount as invested_amount,
        ui.daily_earning,
        ui.daily_roi_percentage,
        ui.invested_at,
        ui.expires_at,
        ui.total_earned,
        DATEDIFF(ui.expires_at, CURDATE()) as days_remaining
      FROM user_investments ui
      JOIN farms f ON ui.farm_id = f.id
      WHERE ui.user_id = ? AND ui.status = 'active'
      ORDER BY ui.invested_at DESC`,
      [userId]
    );
    
    res.json({
      success: true,
      count: rows.length,
      investments: rows
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching farm investments',
      error: error.message
    });
  }
});

// Get user referral earnings
app.get('/api/users/:userId/referrals', async (req, res) => {
  const { userId } = req.params;
  
  try {
    // Get referral stats
    const [stats] = await pool.query(
      `SELECT 
        COUNT(DISTINCT referred_user_id) as total_referrals,
        COALESCE(SUM(initial_bonus), 0) as total_bonus
      FROM referral_earnings
      WHERE referrer_id = ?`,
      [userId]
    );
    
    // Get detailed referral list
    const [details] = await pool.query(
      `SELECT 
        re.referred_user_id,
        u.username as referred_username,
        re.level,
        re.initial_bonus,
        re.total_earned,
        re.created_at
      FROM referral_earnings re
      JOIN users u ON re.referred_user_id = u.id
      WHERE re.referrer_id = ?
      ORDER BY re.created_at DESC
      LIMIT 20`,
      [userId]
    );
    
    res.json({
      success: true,
      stats: stats[0],
      referrals: details
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching referrals',
      error: error.message
    });
  }
});

// Error handling middleware
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found'
  });
});

app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({
    success: false,
    message: 'Internal server error',
    error: err.message
  });
});

// Start the server
startServer();

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🔄 Shutting down gracefully...');
  await pool.end();
  console.log('✅ Database connections closed');
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n🔄 Shutting down gracefully...');
  await pool.end();
  console.log('✅ Database connections closed');
  process.exit(0);
});