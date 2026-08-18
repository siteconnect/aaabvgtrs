"use strict";

module.exports = {
  up: async (queryInterface, Sequelize) => {
    try {
    await queryInterface.addColumn("ChatMessages", "replyToId", {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: {
        model: "ChatMessages",
        key: "id"
      },
      onUpdate: "CASCADE",
      onDelete: "SET NULL"
    });
      } catch (err) {
      console.log("Migration already applied or error:", err.message);
    }
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn("ChatMessages", "replyToId");
  }
};
