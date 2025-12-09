const { getDynamoDB } = require("../dynamodb-client");
const { nanoid } = require("nanoid");

/**
 * Heartbeat Model for DynamoDB
 * Single Table Design pattern
 *
 * Status codes:
 * 0 = DOWN
 * 1 = UP
 * 2 = PENDING
 * 3 = MAINTENANCE
 */
class Heartbeat {
    constructor(data = {}) {
        this.heartbeatId = data.heartbeatId || nanoid();
        this.monitorId = data.monitorId;
        this.status = data.status; // 0=down, 1=up, 2=pending, 3=maintenance
        this.time = data.time || Date.now();
        this.msg = data.msg || "";
        this.ping = data.ping || null; // Response time in ms
        this.important = data.important !== undefined ? data.important : false;
        this.duration = data.duration || 0;
        this.createdAt = data.createdAt || Date.now();

        // DynamoDB keys
        this.PK = `MONITOR#${this.monitorId}`;
        this.SK = `HEARTBEAT#${this.time}#${this.heartbeatId}`;
        this.GSI1PK = `MONITOR#${this.monitorId}`;
        this.GSI1SK = `STATUS#${this.status}#${this.time}`;

        // For daily aggregation queries
        const date = new Date(this.time);
        const dateStr = date.toISOString().split("T")[0]; // YYYY-MM-DD
        this.GSI2PK = `DATE#${dateStr}#MONITOR#${this.monitorId}`;
        this.GSI2SK = `HEARTBEAT#${this.time}`;
    }

    /**
     * Save heartbeat to DynamoDB
     * @returns {Promise<Heartbeat>}
     */
    async save() {
        const db = getDynamoDB();

        const item = {
            PK: this.PK,
            SK: this.SK,
            GSI1PK: this.GSI1PK,
            GSI1SK: this.GSI1SK,
            GSI2PK: this.GSI2PK,
            GSI2SK: this.GSI2SK,
            heartbeatId: this.heartbeatId,
            monitorId: this.monitorId,
            status: this.status,
            time: this.time,
            msg: this.msg,
            ping: this.ping,
            important: this.important,
            duration: this.duration,
            createdAt: this.createdAt,
            entityType: "HEARTBEAT",
        };

        // Set TTL for automatic cleanup (optional)
        // Keep heartbeats for 90 days
        item.ttl = Math.floor(Date.now() / 1000) + (90 * 24 * 60 * 60);

        await db.put(item);
        return this;
    }

    /**
     * Get heartbeat by ID
     * @param {string} heartbeatId
     * @param {string} monitorId
     * @returns {Promise<Heartbeat|null>}
     */
    static async findById(heartbeatId, monitorId) {
        const db = getDynamoDB();

        // We need to know the timestamp to construct SK
        // This would require querying
        const items = await db.query(`MONITOR#${monitorId}`, {
            sk: heartbeatId,
            skCondition: "contains",
        });

        if (items.length === 0) {
            return null;
        }

        return new Heartbeat(items[0]);
    }

    /**
     * Get heartbeats for a monitor
     * @param {string} monitorId
     * @param {number} limit
     * @returns {Promise<Heartbeat[]>}
     */
    static async findByMonitorId(monitorId, limit = 100) {
        const db = getDynamoDB();

        const items = await db.query(`MONITOR#${monitorId}`, {
            sk: "HEARTBEAT#",
            skCondition: "begins_with",
            limit: limit,
            scanIndexForward: false, // Get latest first
        });

        return items.map(item => new Heartbeat(item));
    }

    /**
     * Get heartbeats for a monitor within a time range
     * @param {string} monitorId
     * @param {number} startTime
     * @param {number} endTime
     * @returns {Promise<Heartbeat[]>}
     */
    static async findByTimeRange(monitorId, startTime, endTime) {
        const db = getDynamoDB();

        const items = await db.query(`MONITOR#${monitorId}`, {
            sk: [`HEARTBEAT#${startTime}`, `HEARTBEAT#${endTime}`],
            skCondition: "between",
        });

        return items.map(item => new Heartbeat(item));
    }

    /**
     * Get heartbeats by status
     * @param {string} monitorId
     * @param {number} status
     * @param {number} limit
     * @returns {Promise<Heartbeat[]>}
     */
    static async findByStatus(monitorId, status, limit = 100) {
        const db = getDynamoDB();

        const items = await db.query(`MONITOR#${monitorId}`, {
            sk: `STATUS#${status}#`,
            skCondition: "begins_with",
            indexName: "GSI1",
            limit: limit,
            scanIndexForward: false,
        });

        return items.map(item => new Heartbeat(item));
    }

    /**
     * Get heartbeats for a specific date
     * @param {string} monitorId
     * @param {string} date - YYYY-MM-DD format
     * @returns {Promise<Heartbeat[]>}
     */
    static async findByDate(monitorId, date) {
        const db = getDynamoDB();

        const items = await db.query(`DATE#${date}#MONITOR#${monitorId}`, {
            sk: "HEARTBEAT#",
            skCondition: "begins_with",
            indexName: "GSI2",
        });

        return items.map(item => new Heartbeat(item));
    }

    /**
     * Get latest heartbeat for a monitor
     * @param {string} monitorId
     * @returns {Promise<Heartbeat|null>}
     */
    static async findLatest(monitorId) {
        const heartbeats = await this.findByMonitorId(monitorId, 1);
        return heartbeats.length > 0 ? heartbeats[0] : null;
    }

    /**
     * Delete heartbeat
     * @returns {Promise<void>}
     */
    async delete() {
        const db = getDynamoDB();
        await db.delete(this.PK, this.SK);
    }

    /**
     * Delete all heartbeats for a monitor
     * @param {string} monitorId
     * @returns {Promise<void>}
     */
    static async deleteAllForMonitor(monitorId) {
        const db = getDynamoDB();

        // Get all heartbeats
        const heartbeats = await this.findByMonitorId(monitorId, 1000);

        // Batch delete
        if (heartbeats.length > 0) {
            await db.batchWrite(
                heartbeats.map(h => ({ PK: h.PK, SK: h.SK })),
                "delete"
            );
        }
    }

    /**
     * Calculate uptime for a monitor
     * @param {string} monitorId
     * @param {number} hours - Hours to look back
     * @returns {Promise<number>} Uptime percentage
     */
    static async calculateUptime(monitorId, hours = 24) {
        const endTime = Date.now();
        const startTime = endTime - (hours * 60 * 60 * 1000);

        const heartbeats = await this.findByTimeRange(monitorId, startTime, endTime);

        if (heartbeats.length === 0) {
            return 0;
        }

        const upCount = heartbeats.filter(h => h.status === 1).length;
        return (upCount / heartbeats.length) * 100;
    }

    /**
     * Convert to JSON
     * @returns {object}
     */
    toJSON() {
        return {
            id: this.heartbeatId,
            monitorId: this.monitorId,
            status: this.status,
            time: this.time,
            msg: this.msg,
            ping: this.ping,
            important: this.important,
            duration: this.duration,
            createdAt: this.createdAt,
        };
    }

    /**
     * Get status name
     * @returns {string}
     */
    getStatusName() {
        switch (this.status) {
            case 0:
                return "DOWN";
            case 1:
                return "UP";
            case 2:
                return "PENDING";
            case 3:
                return "MAINTENANCE";
            default:
                return "UNKNOWN";
        }
    }
}

module.exports = { Heartbeat };
