import { Request, Response } from "express";
import * as coachService from "./coach.service";
import { extractId, getUserId } from "../../../shared/utils/request";

const context = async (req: Request, res: Response) => {
    const userId = getUserId(req);

    res.json(await coachService.getContext(userId));
}

const updateAutonomy = async (req: Request, res: Response) => {
    const userId = getUserId(req);

    res.json(await coachService.setAutonomy(userId, req.body.level));
}

const sessionMessages = async (req: Request, res: Response) => {
    const userId = getUserId(req);

    res.json(await coachService.getMessagesForSession(userId, extractId(req)));
}

export { context, updateAutonomy, sessionMessages };
