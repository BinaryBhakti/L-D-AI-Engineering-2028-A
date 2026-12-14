import { Router } from "express";
import {
  approveReview, createReview, createRubric, createSubmission, listReviews, listRubrics, listSubmissions,
} from "./controllers.js";

const router = Router();
router.route("/rubrics").get(listRubrics).post(createRubric);
router.route("/submissions").get(listSubmissions).post(createSubmission);
router.route("/submissions/:id/reviews").get(listReviews).post(createReview);
router.patch("/reviews/:id/approve", approveReview);
export default router;
