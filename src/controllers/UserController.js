import createHttpError from "http-errors";
import { matchedData, validationResult } from "express-validator";

export class UserController {


  constructor(userService, logger) {
    this.userService = userService;
    this.logger = logger;
  }
  async create(req, res, next) {
    try {
      const { firstName, lastName, email, password, tenantId, role } = req.body;
      const user = await this.userService.create({
        firstName,
        lastName,
        email,
        password,
        role,
        tenantId,
      });
      res.status(201).json({ id: user.id });
    } catch (err) {
      next(err);
      return;
    }
  }

  async getAllUsers(req, res, next) {
    try {

      const validateQuery = matchedData(req, { onlyValidData: true })
      console.log('validateQuery :', validateQuery)
      const [users, count] = await this.userService.getAllUsers(validateQuery);
      if (!users) {
        const err = createHttpError(404, "no user found in database");
        next(err);
      }
      res.status(201).json({
        currentPage: validateQuery.currentPage,
        perPage: validateQuery.perPage,
        total: count,
        data: users,
      });
    } catch (err) {
      next(err);
      return;
    }
  }
  async getUser(req, res, next) {
    try {
      const id = req.params.id;
      const user = await this.userService.findById(Number(id));
      res.status(201).json({ id: user.id });
    } catch (err) {
      next(err);
      return;
    }
  }

  async update(req, res, next) {
    try {
      const result = validationResult(req);
      if (!result.isEmpty()) {
        return res.status(400).json({ errors: result.array() });
      }
      const id = req.params.id;
      const { firstName, lastName, email, role, tenantId, password } = req.body;

      const updatedUser = await this.userService.updateUser(Number(id), {
        firstName,
        lastName,
        email,
        role,
        tenantId,
        password,
      });

      this.logger.info("User updated successfully", { userId: id });
      res.status(200).json({ id: updatedUser.id });
    } catch (err) {
      next(err);
      return;
    }
  }

  async delete(req, res, next) {
    try {
      const id = Number(req.params.id);
      const deleted = await this.userService.deleteUser(id);
      if (!deleted) {
        const err = createHttpError(404, "User not found");
        return next(err);
      }
      this.logger.info("user deleted successfully", { userId: id });
      res.status(201).json({ id });
    } catch (err) {
      next(err);
      return;
    }
  }
}
