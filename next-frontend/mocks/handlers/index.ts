import { handlers as authHandlers } from "./auth";
import { handlers as categoryHandlers } from "./categories";
import { handlers as channelHandlers } from "./channels";
import { handlers as commentHandlers } from "./comments";
import { handlers as seedHandlers } from "./_seed";
import { handlers as videoHandlers } from "./videos";

export const handlers = [
  ...authHandlers,
  ...categoryHandlers,
  ...channelHandlers,
  ...commentHandlers,
  ...videoHandlers,
  ...seedHandlers,
];
