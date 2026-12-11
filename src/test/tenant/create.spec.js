import {
  describe,
  it,
  expect,
  beforeAll,
  beforeEach,
  afterAll,
  afterEach,
} from "@jest/globals";
import { AppDataSource } from "../../config/data-source.js";
import request from "supertest";
import createJWKSMock from "mock-jwks";
import app from "../../app.js";
import { Tenant } from "../../entity/Tenants.js";
import { User } from "../../entity/User.js";
import { Roles } from "../../constants/index.js";




describe("POST /tenants", () => {
  let connection;
  let tenantRepository;
  let jwksMock;
  let adminToken;

  const tenantData = {
    name: "Baskin robin",
    address: "2nd Rd BabaNagar yelahanka",
  };

  const createTenant = async (tenantData = {}, accessToken) => {
    return await request(app)
      .post("/tenants")
      .set("Cookie", [`accessToken=${accessToken}`])
      .send(tenantData);
  };

  beforeAll(async () => {
    try {
      jwksMock = createJWKSMock("http://localhost:3000");
      connection = await AppDataSource.initialize();
    } catch (error) {
      console.error("Error during Data Source initialization:", error);
      throw error; // Fail the test immediately if DB doesn't start
    }
  });

  beforeEach(async () => {
    await jwksMock.start();
    if (connection && connection.isInitialized) {
      await connection.dropDatabase();
      // console.log("Database dropped successfully.");
      await connection.synchronize();
      tenantRepository = await connection.getRepository(Tenant);
    }

    adminToken = await jwksMock.token({
      sub: "1",
      role: Roles.ADMIN,
    });
  });

  afterEach(async () => {
    await jwksMock.stop();
  });

  afterAll(async () => {
    if (connection && connection.isInitialized) {
      await connection.destroy();
    }
  });

  it("should return 201 status code", async () => {
    const response = await createTenant(tenantData, adminToken);
    expect(response.statusCode).toBe(201);
  });

  it("should return name and address of tenant", async () => {
    await createTenant(tenantData, adminToken);
    const tenants = await tenantRepository.find({});

    expect(tenants).toHaveLength(1);
    expect(tenants[0].name).toBe(tenantData.name);
    expect(tenants[0].address).toBe(tenantData.address);
  });

  it("should return 401 if user is not authenticated", async () => {
    const response = await createTenant(tenantData);

    expect(response.statusCode).toBe(401);
    const tenants = await tenantRepository.find({});

    expect(tenants).toHaveLength(0);
  });

  it("should return 403 if user is not Admin", async () => {
    const managerToken = await jwksMock.token({
      sub: "1",
      role: Roles.MANAGER,
    });
    const response = await createTenant(tenantData, managerToken);

    expect(response.statusCode).toBe(403);
    const tenants = await tenantRepository.find({});

    expect(tenants).toHaveLength(0);
  });

  it("should get all tenants", async () => {
    await tenantRepository.save({ name: "Tenant 1", address: "Address 1" });

    const response = await request(app).get("/tenants").send();

    expect(response.statusCode).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.total).toBe(1);
    expect(response.body.currentPage).toBe(1);
    expect(response.body.perPage).toBe(10);
  });

  it("should paginate tenants based on currentPage and perPage query params", async () => {
    await tenantRepository.save({ name: "Tenant 1", address: "Address 1" });
    await tenantRepository.save({ name: "Tenant 2", address: "Address 2" });

    const response = await request(app)
      .get("/tenants?currentPage=2&perPage=1")
      .send();

    expect(response.statusCode).toBe(200);
    expect(response.body.currentPage).toBe(2);
    expect(response.body.perPage).toBe(1);
    expect(response.body.total).toBe(2);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].name).toBe("Tenant 2");
  });

  it("should get tenant by id", async () => {
    const tenant = await tenantRepository.save({ name: "Tenant 1", address: "Address 1" });

    const response = await request(app)
      .get(`/tenants/${tenant.id}`)
      .set("Cookie", [`accessToken=${adminToken}`])
      .send();

    expect(response.statusCode).toBe(200);
    expect(response.body.tenant.id).toBe(tenant.id);
  });

  it("should update tenant by id", async () => {
    const tenant = await tenantRepository.save({ name: "Tenant 1", address: "Address 1" });

    const response = await request(app)
      .post(`/tenants/${tenant.id}`)
      .set("Cookie", [`accessToken=${adminToken}`])
      .send({
        name: "Updated Tenant",
        address: "Updated Address",
      });

    expect(response.statusCode).toBe(200);
    const updated = await tenantRepository.findOne({ where: { id: tenant.id } });
    expect(updated.name).toBe("Updated Tenant");
  });

  it("should update tenant via PATCH /tenants/:id", async () => {
    const tenant = await tenantRepository.save({ name: "Tenant 1", address: "Address 1" });

    const response = await request(app)
      .patch(`/tenants/${tenant.id}`)
      .set("Cookie", [`accessToken=${adminToken}`])
      .send({
        name: "Patched Tenant",
        address: "Patched Address",
      });

    expect(response.statusCode).toBe(200);
    const updated = await tenantRepository.findOne({ where: { id: tenant.id } });
    expect(updated.name).toBe("Patched Tenant");
    expect(updated.address).toBe("Patched Address");
  });

  it("should delete tenant by id", async () => {
    const tenant = await tenantRepository.save({ name: "Tenant 1", address: "Address 1" });

    const response = await request(app)
      .delete(`/tenants/${tenant.id}`)
      .set("Cookie", [`accessToken=${adminToken}`])
      .send();

    expect(response.statusCode).toBe(200);
    const deleted = await tenantRepository.findOne({ where: { id: tenant.id } });
    expect(deleted).toBeNull();
  });

  it("should delete tenant even when users are assigned to it", async () => {
    const tenant = await tenantRepository.save({ name: "Tenant 1", address: "Address 1" });
    const userRepository = connection.getRepository(User);
    const managerUser = await userRepository.save({
      firstName: "Manager",
      lastName: "User",
      email: "manager@example.com",
      password: "secret@123",
      role: Roles.MANAGER,
      tenantId: tenant.id,
    });

    const response = await request(app)
      .delete(`/tenants/${tenant.id}`)
      .set("Cookie", [`accessToken=${adminToken}`])
      .send();

    expect(response.statusCode).toBe(200);
    expect(await tenantRepository.findOne({ where: { id: tenant.id } })).toBeNull();
    const updatedManager = await userRepository.findOne({ where: { id: managerUser.id } });
    expect(updatedManager.tenantId).toBeNull();
  });

  it("should return 404 if tenant to get is not found", async () => {
    const response = await request(app)
      .get("/tenants/9999")
      .set("Cookie", [`accessToken=${adminToken}`])
      .send();

    expect(response.statusCode).toBe(404);
  });

  it("should return 400 if tenant name is missing on create", async () => {
    const response = await createTenant({ address: "Address only" }, adminToken);
    expect(response.statusCode).toBe(400);
  });

  it("should return 400 if tenant address is missing on update", async () => {
    const tenant = await tenantRepository.save({ name: "Tenant 1", address: "Address 1" });

    const response = await request(app)
      .post(`/tenants/${tenant.id}`)
      .set("Cookie", [`accessToken=${adminToken}`])
      .send({ name: "New Name" });

    expect(response.statusCode).toBe(400);
  });

  it("should return 404 if tenant to delete is not found", async () => {
    const response = await request(app)
      .delete("/tenants/9999")
      .set("Cookie", [`accessToken=${adminToken}`])
      .send();

    expect(response.statusCode).toBe(404);
  });
});
