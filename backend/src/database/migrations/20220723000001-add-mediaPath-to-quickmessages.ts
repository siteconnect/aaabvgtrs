import { QueryInterface, DataTypes } from "sequelize";

module.exports = {
  up: async (queryInterface: QueryInterface) => {
    try {

       queryInterface.addColumn("QuickMessages", "mediaPath", {
      type: DataTypes.STRING,
      allowNull: true,
      defaultValue: null
    });
     } catch (err: any) {
      console.log("Migration already applied or error:", err.message);
    }
  },

  down: (queryInterface: QueryInterface) => {
    return queryInterface.removeColumn("QuickMessages", "mediaPath");
  }
};
