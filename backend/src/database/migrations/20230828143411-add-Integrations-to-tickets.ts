import { QueryInterface, DataTypes } from "sequelize";

module.exports = {
  up: async (queryInterface: QueryInterface) => {
    try {

       queryInterface.addColumn("Tickets", "useIntegration", {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      allowNull: true,

    }),
       queryInterface.addColumn("Tickets", "integrationId", {
      references: { model: "QueueIntegrations", key: "id" },
        type: DataTypes.INTEGER,
        defaultValue: null,
        allowNull: true,
  
      });

         } catch (err: any) {
      console.log("Migration already applied or error:", err.message);
    }
  },

  down: (queryInterface: QueryInterface) => {
    return Promise.all([
        queryInterface.removeColumn("Tickets", "useIntegration"),
        queryInterface.removeColumn("Tickets", "integrationId"),
    ])
  }
};
