import { QueryInterface, DataTypes } from "sequelize";

module.exports = {
  up: async (queryInterface: QueryInterface) => {
    try {

    return Promise.all([
        queryInterface.addColumn("QuickMessages", "whatsappId", {
        type: DataTypes.INTEGER,
        references: {
          model: "Whatsapps", // Assumes the table name for QuickMessage is "QuickMessages"
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      })
    ]);

          } catch (err: any) {
      console.log("Migration already applied or error:", err.message);
    }
  },

  down: (queryInterface: QueryInterface) => {
    return Promise.all([
      queryInterface.removeColumn("QuickMessages", "whatsappId")
    ]);
  }
};
