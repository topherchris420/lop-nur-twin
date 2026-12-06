import { createFileRoute } from "@tanstack/react-router";
import ReadRespond from "../bethesda/readRespond/ReadRespond";

export const Route = createFileRoute("/read-respond")({ component: ReadRespond });
