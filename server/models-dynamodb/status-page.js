const { getDynamoDB } = require("../dynamodb-client");
const { nanoid } = require("nanoid");

/**
 * StatusPage Model for DynamoDB
 * Single Table Design pattern
 */
class StatusPage {
    constructor(data = {}) {
        this.statusPageId = data.statusPageId || nanoid();
        this.userId = data.userId;
        this.slug = data.slug;
        this.title = data.title || "Status Page";
        this.description = data.description || "";
        this.theme = data.theme || "light";
        this.published = data.published !== undefined ? data.published : true;
        this.showTags = data.showTags !== undefined ? data.showTags : false;
        this.domainNameList = data.domainNameList || [];
        this.monitorList = data.monitorList || []; // Array of {id, name, sendUrl, etc}
        this.customCSS = data.customCSS || "";
        this.icon = data.icon || "";
        this.publicGroupList = data.publicGroupList || [];
        this.createdAt = data.createdAt || Date.now();
        this.updatedAt = data.updatedAt || Date.now();

        // DynamoDB keys
        this.PK = `USER#${this.userId}`;
        this.SK = `STATUS_PAGE#${this.statusPageId}`;
        this.GSI1PK = `SLUG#${this.slug}`;
        this.GSI1SK = `STATUS_PAGE#${this.statusPageId}`;
    }

    /**
     * Save status page to DynamoDB
     * @returns {Promise<StatusPage>}
     */
    async save() {
        const db = getDynamoDB();
        this.updatedAt = Date.now();

        const item = {
            PK: this.PK,
            SK: this.SK,
            GSI1PK: this.GSI1PK,
            GSI1SK: this.GSI1SK,
            statusPageId: this.statusPageId,
            userId: this.userId,
            slug: this.slug,
            title: this.title,
            description: this.description,
            theme: this.theme,
            published: this.published,
            showTags: this.showTags,
            domainNameList: this.domainNameList,
            monitorList: this.monitorList,
            customCSS: this.customCSS,
            icon: this.icon,
            publicGroupList: this.publicGroupList,
            createdAt: this.createdAt,
            updatedAt: this.updatedAt,
            entityType: "STATUS_PAGE",
        };

        await db.put(item);
        return this;
    }

    /**
     * Get status page by ID
     * @param {string} statusPageId
     * @returns {Promise<StatusPage|null>}
     */
    static async findById(statusPageId) {
        const db = getDynamoDB();

        const items = await db.query(`STATUS_PAGE#${statusPageId}`, {
            indexName: "GSI1",
        });

        if (items.length === 0) {
            return null;
        }

        return new StatusPage(items[0]);
    }

    /**
     * Get status page by slug
     * @param {string} slug
     * @returns {Promise<StatusPage|null>}
     */
    static async findBySlug(slug) {
        const db = getDynamoDB();

        const items = await db.query(`SLUG#${slug}`, {
            indexName: "GSI1",
        });

        if (items.length === 0) {
            return null;
        }

        return new StatusPage(items[0]);
    }

    /**
     * Get all status pages for a user
     * @param {string} userId
     * @returns {Promise<StatusPage[]>}
     */
    static async findByUserId(userId) {
        const db = getDynamoDB();

        const items = await db.query(`USER#${userId}`, {
            sk: "STATUS_PAGE#",
            skCondition: "begins_with",
        });

        return items.map(item => new StatusPage(item));
    }

    /**
     * Get all published status pages
     * @returns {Promise<StatusPage[]>}
     */
    static async findPublished() {
        const db = getDynamoDB();

        const items = await db.scan({
            filter: {
                expression: "#published = :published AND #entityType = :entityType",
                values: {
                    ":published": true,
                    ":entityType": "STATUS_PAGE",
                },
            },
        });

        return items.map(item => new StatusPage(item));
    }

    /**
     * Update status page
     * @param {object} updates
     * @returns {Promise<StatusPage>}
     */
    async update(updates) {
        const db = getDynamoDB();

        // Update local properties
        Object.keys(updates).forEach(key => {
            if (key !== "statusPageId" && key !== "userId") {
                this[key] = updates[key];
            }
        });

        this.updatedAt = Date.now();

        // If slug changed, update GSI1PK
        if (updates.slug) {
            this.GSI1PK = `SLUG#${updates.slug}`;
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
     * Delete status page
     * @returns {Promise<void>}
     */
    async delete() {
        const db = getDynamoDB();
        await db.delete(this.PK, this.SK);

        // TODO: Delete associated incidents
    }

    /**
     * Add monitor to status page
     * @param {object} monitor - {id, name, sendUrl, ...}
     * @returns {Promise<StatusPage>}
     */
    async addMonitor(monitor) {
        if (!this.monitorList.find(m => m.id === monitor.id)) {
            this.monitorList.push(monitor);
            await this.save();
        }
        return this;
    }

    /**
     * Remove monitor from status page
     * @param {string} monitorId
     * @returns {Promise<StatusPage>}
     */
    async removeMonitor(monitorId) {
        this.monitorList = this.monitorList.filter(m => m.id !== monitorId);
        await this.save();
        return this;
    }

    /**
     * Get incidents for this status page
     * @param {number} limit
     * @returns {Promise<Array>}
     */
    async getIncidents(limit = 50) {
        const db = getDynamoDB();

        const items = await db.query(`STATUS_PAGE#${this.statusPageId}`, {
            sk: "INCIDENT#",
            skCondition: "begins_with",
            limit: limit,
            scanIndexForward: false, // Latest first
        });

        return items;
    }

    /**
     * Create incident for this status page
     * @param {object} incidentData
     * @returns {Promise<object>}
     */
    async createIncident(incidentData) {
        const db = getDynamoDB();

        const incidentId = nanoid();
        const timestamp = Date.now();

        const incident = {
            PK: `STATUS_PAGE#${this.statusPageId}`,
            SK: `INCIDENT#${timestamp}#${incidentId}`,
            GSI1PK: `INCIDENT#${incidentId}`,
            GSI1SK: `STATUS#${incidentData.style}#${timestamp}`,
            incidentId: incidentId,
            statusPageId: this.statusPageId,
            title: incidentData.title,
            content: incidentData.content,
            style: incidentData.style || "primary", // primary, warning, danger, info
            createdAt: timestamp,
            lastUpdatedAt: timestamp,
            pin: incidentData.pin || false,
            entityType: "INCIDENT",
        };

        await db.put(incident);
        return incident;
    }

    /**
     * Convert to JSON
     * @param {boolean} includeMonitors
     * @returns {object}
     */
    toJSON(includeMonitors = true) {
        const json = {
            id: this.statusPageId,
            userId: this.userId,
            slug: this.slug,
            title: this.title,
            description: this.description,
            theme: this.theme,
            published: this.published,
            showTags: this.showTags,
            domainNameList: this.domainNameList,
            icon: this.icon,
            publicGroupList: this.publicGroupList,
            createdAt: this.createdAt,
            updatedAt: this.updatedAt,
        };

        if (includeMonitors) {
            json.monitorList = this.monitorList;
        }

        return json;
    }

    /**
     * Convert to public JSON (for public status page)
     * @returns {object}
     */
    toPublicJSON() {
        return {
            slug: this.slug,
            title: this.title,
            description: this.description,
            theme: this.theme,
            showTags: this.showTags,
            icon: this.icon,
            publicGroupList: this.publicGroupList,
        };
    }

    /**
     * Validate status page data
     * @returns {object} { valid: boolean, errors: string[] }
     */
    validate() {
        const errors = [];

        if (!this.slug || this.slug.trim().length === 0) {
            errors.push("Slug is required");
        }

        if (this.slug && !/^[a-z0-9-]+$/.test(this.slug)) {
            errors.push("Slug can only contain lowercase letters, numbers, and hyphens");
        }

        if (!this.title || this.title.trim().length === 0) {
            errors.push("Title is required");
        }

        if (!this.userId) {
            errors.push("User ID is required");
        }

        return {
            valid: errors.length === 0,
            errors,
        };
    }
}

module.exports = { StatusPage };
