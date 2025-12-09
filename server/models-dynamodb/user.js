const { getDynamoDB } = require("../dynamodb-client");
const { nanoid } = require("nanoid");
const bcrypt = require("bcryptjs");

/**
 * User Model for DynamoDB
 * Single Table Design pattern
 */
class User {
    constructor(data = {}) {
        this.userId = data.userId || nanoid();
        this.username = data.username;
        this.password = data.password; // Should be hashed
        this.active = data.active !== undefined ? data.active : true;
        this.twoFactorAuth = data.twoFactorAuth !== undefined ? data.twoFactorAuth : false;
        this.twoFactorSecret = data.twoFactorSecret || null;
        this.role = data.role || "user"; // admin, user
        this.createdAt = data.createdAt || Date.now();
        this.updatedAt = data.updatedAt || Date.now();

        // DynamoDB keys
        this.PK = `USER#${this.userId}`;
        this.SK = "PROFILE";
        this.GSI1PK = `USERNAME#${this.username}`;
        this.GSI1SK = `USER#${this.userId}`;
    }

    /**
     * Hash password before saving
     * @param {string} plainPassword
     */
    async setPassword(plainPassword) {
        this.password = await bcrypt.hash(plainPassword, 10);
    }

    /**
     * Verify password
     * @param {string} plainPassword
     * @returns {Promise<boolean>}
     */
    async verifyPassword(plainPassword) {
        return await bcrypt.compare(plainPassword, this.password);
    }

    /**
     * Save user to DynamoDB
     * @returns {Promise<User>}
     */
    async save() {
        const db = getDynamoDB();
        this.updatedAt = Date.now();

        const item = {
            PK: this.PK,
            SK: this.SK,
            GSI1PK: this.GSI1PK,
            GSI1SK: this.GSI1SK,
            userId: this.userId,
            username: this.username,
            password: this.password,
            active: this.active,
            twoFactorAuth: this.twoFactorAuth,
            twoFactorSecret: this.twoFactorSecret,
            role: this.role,
            createdAt: this.createdAt,
            updatedAt: this.updatedAt,
            entityType: "USER",
        };

        await db.put(item);
        return this;
    }

    /**
     * Get user by ID
     * @param {string} userId
     * @returns {Promise<User|null>}
     */
    static async findById(userId) {
        const db = getDynamoDB();

        const item = await db.get(`USER#${userId}`, "PROFILE");

        if (!item) {
            return null;
        }

        return new User(item);
    }

    /**
     * Get user by username
     * @param {string} username
     * @returns {Promise<User|null>}
     */
    static async findByUsername(username) {
        const db = getDynamoDB();

        const items = await db.query(`USERNAME#${username}`, {
            indexName: "GSI1",
        });

        if (items.length === 0) {
            return null;
        }

        return new User(items[0]);
    }

    /**
     * Get all users
     * @returns {Promise<User[]>}
     */
    static async findAll() {
        const db = getDynamoDB();

        const items = await db.scan({
            filter: {
                expression: "#entityType = :entityType",
                values: {
                    ":entityType": "USER",
                },
            },
        });

        return items.map(item => new User(item));
    }

    /**
     * Update user
     * @param {object} updates
     * @returns {Promise<User>}
     */
    async update(updates) {
        const db = getDynamoDB();

        // Update local properties
        Object.keys(updates).forEach(key => {
            if (key !== "userId" && key !== "password") {
                this[key] = updates[key];
            }
        });

        this.updatedAt = Date.now();

        // If username changed, update GSI1PK
        if (updates.username) {
            this.GSI1PK = `USERNAME#${updates.username}`;
        }

        // Update in DynamoDB
        const updatedItem = await db.update(this.PK, this.SK, {
            ...updates,
            GSI1PK: this.GSI1PK,
            updatedAt: this.updatedAt,
        });

        Object.assign(this, updatedItem);
        return this;
    }

    /**
     * Delete user
     * @returns {Promise<void>}
     */
    async delete() {
        const db = getDynamoDB();
        await db.delete(this.PK, this.SK);

        // TODO: Cascade delete user's monitors, notifications, etc.
    }

    /**
     * Convert to JSON
     * @param {boolean} includeSensitive
     * @returns {object}
     */
    toJSON(includeSensitive = false) {
        const json = {
            id: this.userId,
            username: this.username,
            active: this.active,
            twoFactorAuth: this.twoFactorAuth,
            role: this.role,
            createdAt: this.createdAt,
            updatedAt: this.updatedAt,
        };

        if (includeSensitive) {
            json.twoFactorSecret = this.twoFactorSecret;
        }

        // Never include password in JSON
        return json;
    }

    /**
     * Validate user data
     * @returns {object} { valid: boolean, errors: string[] }
     */
    validate() {
        const errors = [];

        if (!this.username || this.username.trim().length === 0) {
            errors.push("Username is required");
        }

        if (this.username && this.username.length < 3) {
            errors.push("Username must be at least 3 characters");
        }

        if (this.username && this.username.length > 50) {
            errors.push("Username must be less than 50 characters");
        }

        if (!this.password) {
            errors.push("Password is required");
        }

        return {
            valid: errors.length === 0,
            errors,
        };
    }

    /**
     * Get user's monitors
     * @returns {Promise<Array>}
     */
    async getMonitors() {
        const { Monitor } = require("./monitor");
        return await Monitor.findByUserId(this.userId);
    }

    /**
     * Get user's notifications
     * @returns {Promise<Array>}
     */
    async getNotifications() {
        const db = getDynamoDB();

        const items = await db.query(`USER#${this.userId}`, {
            sk: "NOTIFICATION#",
            skCondition: "begins_with",
        });

        return items;
    }
}

module.exports = { User };
