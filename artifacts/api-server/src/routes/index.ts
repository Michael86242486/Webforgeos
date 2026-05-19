import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import projectsRouter from "./projects";
import statsRouter from "./stats";
import collaborationRouter from "./collaboration";
import chatRouter from "./chat";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(projectsRouter);
router.use(statsRouter);
router.use(collaborationRouter);
router.use(chatRouter);

export default router;
