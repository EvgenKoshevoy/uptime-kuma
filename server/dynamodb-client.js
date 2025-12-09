const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const {
    DynamoDBDocumentClient,
    GetCommand,
    PutCommand,
    UpdateCommand,
    DeleteCommand,
    QueryCommand,
    ScanCommand,
    BatchGetCommand,
    BatchWriteCommand,
} = require("@aws-sdk/lib-dynamodb");
const { fromEnv, fromIni } = require("@aws-sdk/credential-providers");

/**
 * DynamoDB Client Service for Uptime Kuma
 * Implements Single Table Design pattern
 */
class DynamoDBService {
    constructor() {
        this.tableName = process.env.DYNAMODB_TABLE_NAME || "uptime-kuma";
        this.region = process.env.AWS_REGION || "us-east-1";

        // Initialize DynamoDB client
        const client = new DynamoDBClient({
            region: this.region,
            credentials: process.env.AWS_ACCESS_KEY_ID
                ? fromEnv()
                : fromIni(),
        });

        // Document client for simplified operations
        this.docClient = DynamoDBDocumentClient.from(client, {
            marshallOptions: {
                removeUndefinedValues: true,
                convertEmptyValues: false,
            },
        });
    }

    /**
     * Get a single item
     * @param {string} pk - Partition key
     * @param {string} sk - Sort key
     * @returns {Promise<object|null>}
     */
    async get(pk, sk) {
        try {
            const response = await this.docClient.send(
                new GetCommand({
                    TableName: this.tableName,
                    Key: { PK: pk, SK: sk },
                })
            );
            return response.Item || null;
        } catch (error) {
            console.error("DynamoDB Get Error:", error);
            throw error;
        }
    }

    /**
     * Put an item
     * @param {object} item - Item to store
     * @returns {Promise<void>}
     */
    async put(item) {
        try {
            await this.docClient.send(
                new PutCommand({
                    TableName: this.tableName,
                    Item: item,
                })
            );
        } catch (error) {
            console.error("DynamoDB Put Error:", error);
            throw error;
        }
    }

    /**
     * Update an item
     * @param {string} pk - Partition key
     * @param {string} sk - Sort key
     * @param {object} updates - Fields to update
     * @returns {Promise<object>}
     */
    async update(pk, sk, updates) {
        const updateExpression = [];
        const expressionAttributeNames = {};
        const expressionAttributeValues = {};

        Object.keys(updates).forEach((key, index) => {
            const placeholder = `#attr${index}`;
            const valuePlaceholder = `:val${index}`;
            updateExpression.push(`${placeholder} = ${valuePlaceholder}`);
            expressionAttributeNames[placeholder] = key;
            expressionAttributeValues[valuePlaceholder] = updates[key];
        });

        try {
            const response = await this.docClient.send(
                new UpdateCommand({
                    TableName: this.tableName,
                    Key: { PK: pk, SK: sk },
                    UpdateExpression: `SET ${updateExpression.join(", ")}`,
                    ExpressionAttributeNames: expressionAttributeNames,
                    ExpressionAttributeValues: expressionAttributeValues,
                    ReturnValues: "ALL_NEW",
                })
            );
            return response.Attributes;
        } catch (error) {
            console.error("DynamoDB Update Error:", error);
            throw error;
        }
    }

    /**
     * Delete an item
     * @param {string} pk - Partition key
     * @param {string} sk - Sort key
     * @returns {Promise<void>}
     */
    async delete(pk, sk) {
        try {
            await this.docClient.send(
                new DeleteCommand({
                    TableName: this.tableName,
                    Key: { PK: pk, SK: sk },
                })
            );
        } catch (error) {
            console.error("DynamoDB Delete Error:", error);
            throw error;
        }
    }

    /**
     * Query items
     * @param {string} pk - Partition key
     * @param {object} options - Query options
     * @returns {Promise<Array>}
     */
    async query(pk, options = {}) {
        const params = {
            TableName: this.tableName,
            KeyConditionExpression: "PK = :pk",
            ExpressionAttributeValues: {
                ":pk": pk,
            },
        };

        // Sort key condition
        if (options.sk) {
            if (options.skCondition === "begins_with") {
                params.KeyConditionExpression += " AND begins_with(SK, :sk)";
                params.ExpressionAttributeValues[":sk"] = options.sk;
            } else if (options.skCondition === "between") {
                params.KeyConditionExpression += " AND SK BETWEEN :sk1 AND :sk2";
                params.ExpressionAttributeValues[":sk1"] = options.sk[0];
                params.ExpressionAttributeValues[":sk2"] = options.sk[1];
            } else {
                params.KeyConditionExpression += " AND SK = :sk";
                params.ExpressionAttributeValues[":sk"] = options.sk;
            }
        }

        // Filter expression
        if (options.filter) {
            params.FilterExpression = options.filter.expression;
            Object.assign(params.ExpressionAttributeValues, options.filter.values);
        }

        // Limit
        if (options.limit) {
            params.Limit = options.limit;
        }

        // Sort order
        if (options.scanIndexForward !== undefined) {
            params.ScanIndexForward = options.scanIndexForward;
        }

        // GSI
        if (options.indexName) {
            params.IndexName = options.indexName;
            params.KeyConditionExpression = params.KeyConditionExpression.replace("PK", "GSI1PK");
            if (options.sk) {
                params.KeyConditionExpression = params.KeyConditionExpression.replace("SK", "GSI1SK");
            }
            params.ExpressionAttributeValues = Object.fromEntries(
                Object.entries(params.ExpressionAttributeValues).map(([k, v]) =>
                    [k === ":pk" ? ":gsi1pk" : k, v]
                )
            );
            params.KeyConditionExpression = params.KeyConditionExpression.replace(":pk", ":gsi1pk");
        }

        try {
            const items = [];
            let lastEvaluatedKey = null;

            do {
                if (lastEvaluatedKey) {
                    params.ExclusiveStartKey = lastEvaluatedKey;
                }

                const response = await this.docClient.send(new QueryCommand(params));
                items.push(...(response.Items || []));
                lastEvaluatedKey = response.LastEvaluatedKey;

                // Break if we have a limit
                if (options.limit) {
                    break;
                }
            } while (lastEvaluatedKey);

            return items;
        } catch (error) {
            console.error("DynamoDB Query Error:", error);
            throw error;
        }
    }

    /**
     * Scan items (use sparingly)
     * @param {object} options - Scan options
     * @returns {Promise<Array>}
     */
    async scan(options = {}) {
        const params = {
            TableName: this.tableName,
        };

        if (options.filter) {
            params.FilterExpression = options.filter.expression;
            params.ExpressionAttributeValues = options.filter.values;
        }

        if (options.limit) {
            params.Limit = options.limit;
        }

        try {
            const items = [];
            let lastEvaluatedKey = null;

            do {
                if (lastEvaluatedKey) {
                    params.ExclusiveStartKey = lastEvaluatedKey;
                }

                const response = await this.docClient.send(new ScanCommand(params));
                items.push(...(response.Items || []));
                lastEvaluatedKey = response.LastEvaluatedKey;

                if (options.limit) {
                    break;
                }
            } while (lastEvaluatedKey);

            return items;
        } catch (error) {
            console.error("DynamoDB Scan Error:", error);
            throw error;
        }
    }

    /**
     * Batch get items
     * @param {Array<{pk: string, sk: string}>} keys
     * @returns {Promise<Array>}
     */
    async batchGet(keys) {
        const chunks = [];
        for (let i = 0; i < keys.length; i += 100) {
            chunks.push(keys.slice(i, i + 100));
        }

        const allItems = [];

        for (const chunk of chunks) {
            try {
                const response = await this.docClient.send(
                    new BatchGetCommand({
                        RequestItems: {
                            [this.tableName]: {
                                Keys: chunk.map(k => ({ PK: k.pk, SK: k.sk })),
                            },
                        },
                    })
                );
                allItems.push(...(response.Responses[this.tableName] || []));
            } catch (error) {
                console.error("DynamoDB BatchGet Error:", error);
                throw error;
            }
        }

        return allItems;
    }

    /**
     * Batch write items
     * @param {Array<object>} items - Items to write
     * @param {string} operation - 'put' or 'delete'
     * @returns {Promise<void>}
     */
    async batchWrite(items, operation = "put") {
        const chunks = [];
        for (let i = 0; i < items.length; i += 25) {
            chunks.push(items.slice(i, i + 25));
        }

        for (const chunk of chunks) {
            const requests = chunk.map(item => {
                if (operation === "delete") {
                    return {
                        DeleteRequest: {
                            Key: { PK: item.PK, SK: item.SK },
                        },
                    };
                } else {
                    return {
                        PutRequest: {
                            Item: item,
                        },
                    };
                }
            });

            try {
                await this.docClient.send(
                    new BatchWriteCommand({
                        RequestItems: {
                            [this.tableName]: requests,
                        },
                    })
                );
            } catch (error) {
                console.error("DynamoDB BatchWrite Error:", error);
                throw error;
            }
        }
    }

    /**
     * Helper: Generate timestamp
     * @returns {number}
     */
    timestamp() {
        return Date.now();
    }

    /**
     * Helper: Generate UUID
     * @returns {string}
     */
    generateId() {
        const { nanoid } = require("nanoid");
        return nanoid();
    }
}

// Singleton instance
let instance = null;

module.exports = {
    getDynamoDB: () => {
        if (!instance) {
            instance = new DynamoDBService();
        }
        return instance;
    },
    DynamoDBService,
};
