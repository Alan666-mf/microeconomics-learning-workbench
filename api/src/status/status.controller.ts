import { Controller, Get, Header } from "@nestjs/common";
import { StatusService } from "./status.service";

@Controller("status")
export class StatusController {
  constructor(private readonly status: StatusService) {}

  @Get()
  @Header("Cache-Control", "no-store, max-age=0")
  getStatus() {
    return this.status.getStatus();
  }
}
