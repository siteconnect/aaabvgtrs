import { QueryInterface, DataTypes } from "sequelize";

module.exports = {
  up: async (queryInterface: QueryInterface) => {
    try {

    return Promise.all([
        queryInterface.addColumn("Whatsapps", "waba_webhook_id", {
        type: DataTypes.INTEGER,
        allowNull: true,
      })
    ]);

          } catch (err: any) {
      console.log("Migration already applied or error:", err.message);
    }
  },

  down: (queryInterface: QueryInterface) => {
    return Promise.all([
      queryInterface.removeColumn("Whatsapps", "waba_webhook_id")
    ]);
  }
};
