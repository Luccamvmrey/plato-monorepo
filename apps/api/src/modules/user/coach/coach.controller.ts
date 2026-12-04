import { Request, Response } from "express";
import * as coachService from "./coach.service";
import { getUserId } from "../../../shared/utils/request";

const context = async (req: Request, res: Response) => {
    const userId = getUserId(req);

    res.json(await coachService.getContext(userId));
}

export { context };
