import { QueryInterface, DataTypes } from "sequelize";

module.exports = {
  up: async (queryInterface: QueryInterface) => {
    try {

       queryInterface.addColumn("Messages", "ticketTrakingId", {
      type: DataTypes.INTEGER,
      references: { model: "TicketTraking", key: "id" },
      onUpdate: "SET NULL",
      onDelete: "SET NULL"
    });
     } catch (err: any) {
      console.log("Migration already applied or error:", err.message);
    }
  },

  down: (queryInterface: QueryInterface) => {
    return queryInterface.removeColumn("Messages", "ticketTrakingId");
  }
};
