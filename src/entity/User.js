import { EntitySchema } from "typeorm";

export const User = new EntitySchema({
  name: "User",
  tableName: "users", // Maps to the "users" table in PostgreSQL
  columns: {
    id: {
      primary: true,
      unique: true,
      type: "int",
      generated: true, // Auto-incrementing primary key
    },
    firstName: {
      type: "varchar",
    },
    lastName: {
      type: "varchar",
    },
    email: {
      type: "varchar",
      unique: true,
    },
    password: {
      type: "varchar",
      select: false,
    },
    role: {
      type: "varchar",
    },
    tenantId: {
      type: "int",
      nullable: true,
    },
     createdAt: {
      type: "timestamp",
      createDate: true,
      default: () => "CURRENT_TIMESTAMP",
    },
    updatedAt: {
      type: "timestamp",
      updateDate: true,
      default: () => "CURRENT_TIMESTAMP",
      onUpdate: () => "CURRENT_TIMESTAMP",
    },
  },

  relations: {
    refreshTokens: {
      type: "one-to-many",
      target: "RefreshToken",
      inverseSide: "user",
    },
    tenant: {
      type: "many-to-one",
      target: "Tenant",
      joinColumn: { name: "tenantId" },
      nullable: true,
      onDelete: "SET NULL",
    },
  },
});
