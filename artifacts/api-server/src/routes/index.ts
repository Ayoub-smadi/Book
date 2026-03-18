import { Router, type IRouter } from "express";
import healthRouter from "./health";
import booksRouter from "./books/index.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use(booksRouter);

export default router;
