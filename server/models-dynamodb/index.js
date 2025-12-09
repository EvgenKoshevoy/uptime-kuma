/**
 * DynamoDB Models Export
 * All models use Single Table Design pattern
 */

const { Monitor } = require("./monitor");
const { User } = require("./user");
const { Heartbeat } = require("./heartbeat");
const { StatusPage } = require("./status-page");

module.exports = {
    Monitor,
    User,
    Heartbeat,
    StatusPage,
};
