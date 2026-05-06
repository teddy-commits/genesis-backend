const db = require('../db');
const crypto = require('crypto');

class User {
  
    static generateReferralCode() {
        return crypto.randomBytes(4).toString('hex').toUpperCase();
    }

    static async createUser(userData) {
        const { phone, full_name, email, password, referred_by_code } = userData;
    
        const referral_code = this.generateReferralCode();
        let referred_by = null;
        
        if (referred_by_code) {
            const [referrer] = await db.execute(
                'SELECT id FROM users WHERE referral_code = ?',
                [referred_by_code]
            );
            
            if (referrer.length > 0) {
                referred_by = referrer[0].id;
            }
        }
        
        const [result] = await db.execute(
            `INSERT INTO users (phone, full_name, email, password, referral_code, referred_by) 
             VALUES (?, ?, ?, ?, ?, ?)`,
            [phone, full_name, email, password, referral_code, referred_by]
        );
  
        const [newUser] = await db.execute(
            'SELECT id, phone, full_name, email, referral_code, referred_by, created_at FROM users WHERE id = ?',
            [result.insertId]
        );
        
        return newUser[0];
    }

    static async findByEmail(email) {
        const [users] = await db.execute(
            'SELECT * FROM users WHERE email = ?',
            [email]
        );
        return users[0];
    }

    static async findByPhone(phone) {
        const [users] = await db.execute(
            'SELECT * FROM users WHERE phone = ?',
            [phone]
        );
        return users[0];
    }

    // Find user by ID
    static async findById(id) {
        const [users] = await db.execute(
            `SELECT id, phone, full_name, email, referral_code, referred_by, 
                    email_verified, is_active, created_at, last_login 
             FROM users WHERE id = ?`,
            [id]
        );
        return users[0];
    }

    // Update last login time
    static async updateLastLogin(id) {
        await db.execute(
            'UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?',
            [id]
        );
    }

    // Get user's referrer info
    static async getReferrerInfo(userId) {
        const [result] = await db.execute(
            `SELECT u2.id, u2.full_name, u2.email, u2.referral_code 
             FROM users u1 
             JOIN users u2 ON u1.referred_by = u2.id 
             WHERE u1.id = ?`,
            [userId]
        );
        return result[0];
    }

    // Get all users referred by this user
    static async getReferredUsers(userId) {
        const [users] = await db.execute(
            `SELECT id, full_name, email, phone, created_at 
             FROM users 
             WHERE referred_by = ? 
             ORDER BY created_at DESC`,
            [userId]
        );
        return users;
    }

    // Verify email
    static async verifyEmail(userId) {
        await db.execute(
            'UPDATE users SET email_verified = 1 WHERE id = ?',
            [userId]
        );
    }

    // Update user profile
    static async updateUser(userId, updateData) {
        const { full_name, phone, profile_picture } = updateData;
        const [result] = await db.execute(
            'UPDATE users SET full_name = ?, phone = ?, profile_picture = ? WHERE id = ?',
            [full_name, phone, profile_picture, userId]
        );
        return result.affectedRows > 0;
    }

    // Deactivate user account
    static async deactivateUser(userId) {
        await db.execute(
            'UPDATE users SET is_active = 0 WHERE id = ?',
            [userId]
        );
    }
}

module.exports = User;