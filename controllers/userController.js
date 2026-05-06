const UserModel = require('../models/user');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

class UserController {
    static async register(req, res) {
        try {
            const { phone, full_name, email, password, referred_by_code } = req.body;
            
            if (!phone || !full_name || !email || !password) {
                return res.status(400).json({
                    success: false,
                    message: 'Phone number, full name, email and password are required'
                });
            }
            
            const existingEmail = await UserModel.findByEmail(email);
            if (existingEmail) {
                return res.status(409).json({
                    success: false,
                    message: 'Email already registered'
                });
            }
            
            const existingPhone = await UserModel.findByPhone(phone);
            if (existingPhone) {
                return res.status(409).json({
                    success: false,
                    message: 'Phone number already registered'
                });
            }
            
            const hashedPassword = await bcrypt.hash(password, 10);
  
            const newUser = await UserModel.createUser({
                phone,
                full_name,
                email,
                password: hashedPassword,
                referred_by_code
            });
            
            const token = jwt.sign(
                { userId: newUser.id, email: newUser.email },
                process.env.JWT_SECRET || 'your-secret-key',
                { expiresIn: '7d' }
            );
            
            res.status(201).json({
                success: true,
                message: 'User registered successfully',
                data: {
                    user: newUser,
                    token
                }
            });
            
        } catch (error) {
            console.error('Registration error:', error);
            res.status(500).json({
                success: false,
                message: 'Error registering user',
                error: error.message
            });
        }
    }
    

    static async login(req, res) {
        try {
            const { email, password } = req.body;
            
            if (!email || !password) {
                return res.status(400).json({
                    success: false,
                    message: 'Email and password are required'
                });
            }
            const user = await UserModel.findByEmail(email);
            
            if (!user) {
                return res.status(401).json({
                    success: false,
                    message: 'Invalid email or password'
                });
            }
       
            if (!user.is_active) {
                return res.status(401).json({
                    success: false,
                    message: 'Account is deactivated'
                });
            }
            
            const isValidPassword = await bcrypt.compare(password, user.password);
            
            if (!isValidPassword) {
                return res.status(401).json({
                    success: false,
                    message: 'Invalid email or password'
                });
            }
            
            await UserModel.updateLastLogin(user.id);
            
            const token = jwt.sign(
                { userId: user.id, email: user.email },
                process.env.JWT_SECRET || 'your-secret-key',
                { expiresIn: '7d' }
            );
            
            const userData = {
                id: user.id,
                phone: user.phone,
                full_name: user.full_name,
                email: user.email,
                referral_code: user.referral_code,
                referred_by: user.referred_by,
                email_verified: user.email_verified,
                is_active: user.is_active,
                created_at: user.created_at
            };
            
            res.status(200).json({
                success: true,
                message: 'Login successful',
                data: {
                    user: userData,
                    token
                }
            });
            
        } catch (error) {
            console.error('Login error:', error);
            res.status(500).json({
                success: false,
                message: 'Error during login',
                error: error.message
            });
        }
    }
    
    static async getProfile(req, res) {
        try {
            const userId = req.user.userId;
            const user = await UserModel.findById(userId);
            
            if (!user) {
                return res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
            }
            
            let referrerInfo = null;
            if (user.referred_by) {
                referrerInfo = await UserModel.getReferrerInfo(userId);
            }
            
            const referredUsers = await UserModel.getReferredUsers(userId);
            
            res.status(200).json({
                success: true,
                data: {
                    user,
                    referrer_info: referrerInfo,
                    referred_users_count: referredUsers.length,
                    referred_users: referredUsers
                }
            });
            
        } catch (error) {
            console.error('Get profile error:', error);
            res.status(500).json({
                success: false,
                message: 'Error fetching profile',
                error: error.message
            });
        }
    }
    
    static async updateProfile(req, res) {
        try {
            const userId = req.user.userId;
            const { full_name, phone, profile_picture } = req.body;
            
            const updated = await UserModel.updateUser(userId, {
                full_name,
                phone,
                profile_picture
            });
            
            if (!updated) {
                return res.status(404).json({
                    success: false,
                    message: 'User not found or no changes made'
                });
            }
            
            const updatedUser = await UserModel.findById(userId);
            
            res.status(200).json({
                success: true,
                message: 'Profile updated successfully',
                data: { user: updatedUser }
            });
            
        } catch (error) {
            console.error('Update profile error:', error);
            res.status(500).json({
                success: false,
                message: 'Error updating profile',
                error: error.message
            });
        }
    }
}

module.exports = UserController;