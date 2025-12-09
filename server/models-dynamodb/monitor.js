const { getDynamoDB } = require("../dynamodb-client");
const { nanoid } = require("nanoid");

/**
 * Monitor Model for DynamoDB
 * Single Table Design pattern
 */
class Monitor {
    constructor(data = {}) {
        this.monitorId = data.monitorId || nanoid();
        this.userId = data.userId;
        this.name = data.name;
        this.description = data.description || "";
        this.type = data.type || "http"; // http, ping, tcp, dns, etc
        this.url = data.url;
        this.interval = data.interval || 60;
        this.retryInterval = data.retryInterval || 60;
        this.maxRetries = data.maxRetries || 3;
        this.active = data.active !== undefined ? data.active : true;
        this.parent = data.parent || null;
        this.tags = data.tags || [];
        this.notificationIdList = data.notificationIdList || [];

        // Type-specific fields
        this.method = data.method || "GET";
        this.headers = data.headers || null;
        this.body = data.body || null;
        this.auth = data.auth || null;
        this.timeout = data.timeout || 48;
        this.acceptedStatusCodes = data.acceptedStatusCodes || ["200-299"];

        // Metadata
        this.createdAt = data.createdAt || Date.now();
        this.updatedAt = data.updatedAt || Date.now();

        // DynamoDB keys
        this.PK = `USER#${this.userId}`;
        this.SK = `MONITOR#${this.monitorId}`;
        this.GSI1PK = `MONITOR#${this.monitorId}`;
        this.GSI1SK = `TYPE#${this.type}`;
        this.GSI2PK = `USER#${this.userId}`;
        this.GSI2SK = `CREATED#${this.createdAt}`;
    }

    /**
     * Save monitor to DynamoDB
     * @returns {Promise<Monitor>}
     */
    async save() {
        const db = getDynamoDB();
        this.updatedAt = Date.now();

        const item = {
            PK: this.PK,
            SK: this.SK,
            GSI1PK: this.GSI1PK,
            GSI1SK: this.GSI1SK,
            GSI2PK: this.GSI2PK,
            GSI2SK: this.GSI2SK,
            monitorId: this.monitorId,
            userId: this.userId,
            name: this.name,
            description: this.description,
            type: this.type,
            url: this.url,
            interval: this.interval,
            retryInterval: this.retryInterval,
            maxRetries: this.maxRetries,
            active: this.active,
            parent: this.parent,
            tags: this.tags,
            notificationIdList: this.notificationIdList,
            method: this.method,
            headers: this.headers,
            body: this.body,
            auth: this.auth,
            timeout: this.timeout,
            acceptedStatusCodes: this.acceptedStatusCodes,
            createdAt: this.createdAt,
            updatedAt: this.updatedAt,
            entityType: "MONITOR",
        };

        await db.put(item);
        return this;
    }

    /**
     * Get monitor by ID
     * @param {string} monitorId
     * @returns {Promise<Monitor|null>}
     */
    static async findById(monitorId) {
        const db = getDynamoDB();

        // Query using GSI1
        const items = await db.query(`MONITOR#${monitorId}`, {
            indexName: "GSI1",
        });

        if (items.length === 0) {
            return null;
        }

        return new Monitor(items[0]);
    }

    /**
     * Get all monitors for a user
     * @param {string} userId
     * @returns {Promise<Monitor[]>}
     */
    static async findByUserId(userId) {
        const db = getDynamoDB();

        const items = await db.query(`USER#${userId}`, {
            sk: "MONITOR#",
            skCondition: "begins_with",
        });

        return items.map(item => new Monitor(item));
    }

    /**
     * Get monitors by type
     * @param {string} type
     * @returns {Promise<Monitor[]>}
     */
    static async findByType(type) {
        const db = getDynamoDB();

        // This would require a scan or a specific GSI
        // For now, we'll use scan with filter
        const items = await db.scan({
            filter: {
                expression: "#type = :type",
                values: {
                    ":type": type,
                },
            },
        });

        return items.filter(item => item.entityType === "MONITOR")
            .map(item => new Monitor(item));
    }

    /**
     * Update monitor
     * @param {object} updates
     * @returns {Promise<Monitor>}
     */
    async update(updates) {
        const db = getDynamoDB();

        // Update local properties
        Object.keys(updates).forEach(key => {
            if (key !== "monitorId" && key !== "userId") {
                this[key] = updates[key];
            }
        });

        this.updatedAt = Date.now();

        // Update in DynamoDB
        const updatedItem = await db.update(this.PK, this.SK, {
            ...updates,
            updatedAt: this.updatedAt,
        });

        // Update local instance with returned data
        Object.assign(this, updatedItem);
        return this;
    }

    /**
     * Delete monitor
     * @returns {Promise<void>}
     */
    async delete() {
        const db = getDynamoDB();
        await db.delete(this.PK, this.SK);
    }

    /**
     * Get all active monitors
     * @returns {Promise<Monitor[]>}
     */
    static async findActive() {
        const db = getDynamoDB();

        const items = await db.scan({
            filter: {
                expression: "#active = :active AND #entityType = :entityType",
                values: {
                    ":active": true,
                    ":entityType": "MONITOR",
                },
            },
        });

        return items.map(item => new Monitor(item));
    }

    /**
     * Convert to JSON
     * @param {boolean} includeSensitive
     * @returns {object}
     */
    toJSON(includeSensitive = false) {
        const json = {
            id: this.monitorId,
            userId: this.userId,
            name: this.name,
            description: this.description,
            type: this.type,
            url: this.url,
            interval: this.interval,
            retryInterval: this.retryInterval,
            maxRetries: this.maxRetries,
            active: this.active,
            parent: this.parent,
            tags: this.tags,
            notificationIdList: this.notificationIdList,
            method: this.method,
            timeout: this.timeout,
            acceptedStatusCodes: this.acceptedStatusCodes,
            createdAt: this.createdAt,
            updatedAt: this.updatedAt,
        };

        if (includeSensitive) {
            json.headers = this.headers;
            json.body = this.body;
            json.auth = this.auth;
        }

        return json;
    }

    /**
     * Convert to public JSON (limited data)
     * @returns {object}
     */
    toPublicJSON() {
        return {
            id: this.monitorId,
            name: this.name,
            type: this.type,
        };
    }

    /**
     * Validate monitor data
     * @returns {object} { valid: boolean, errors: string[] }
     */
    validate() {
        const errors = [];

        if (!this.name || this.name.trim().length === 0) {
            errors.push("Monitor name is required");
        }

        if (!this.userId) {
            errors.push("User ID is required");
        }

        if (!this.type) {
            errors.push("Monitor type is required");
        }

        if (!this.url || this.url.trim().length === 0) {
            errors.push("URL is required");
        }

        if (this.interval < 20 || this.interval > 86400) {
            errors.push("Interval must be between 20 and 86400 seconds");
        }

        return {
            valid: errors.length === 0,
            errors,
        };
    }

    /**
     * Get tags for this monitor
     * @returns {Promise<Array>}
     */
    async getTags() {
        const db = getDynamoDB();

        // Query monitor-tag relationships
        const items = await db.query(`MONITOR#${this.monitorId}`, {
            sk: "TAG#",
            skCondition: "begins_with",
        });

        // Get tag details
        if (items.length === 0) {
            return [];
        }

        const tagKeys = items.map(item => ({
            pk: `TAG#${item.tagId}`,
            sk: "METADATA",
        }));

        const tags = await db.batchGet(tagKeys);
        return tags;
    }

    /**
     * Add tag to monitor
     * @param {string} tagId
     * @returns {Promise<void>}
     */
    async addTag(tagId) {
        const db = getDynamoDB();

        const item = {
            PK: `MONITOR#${this.monitorId}`,
            SK: `TAG#${tagId}`,
            GSI1PK: `TAG#${tagId}`,
            GSI1SK: `MONITOR#${this.monitorId}`,
            monitorId: this.monitorId,
            tagId: tagId,
            entityType: "MONITOR_TAG",
        };

        await db.put(item);
    }

    /**
     * Remove tag from monitor
     * @param {string} tagId
     * @returns {Promise<void>}
     */
    async removeTag(tagId) {
        const db = getDynamoDB();
        await db.delete(`MONITOR#${this.monitorId}`, `TAG#${tagId}`);
    }
}

module.exports = { Monitor };
