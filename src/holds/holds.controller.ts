import { Body, Controller, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AccessTokenPayload } from '../auth/auth.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { CreateHoldDto } from './dto/create-hold.dto';
import { Hold } from './hold.entity';
import { HoldsService } from './holds.service';

@ApiTags('holds')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
@Controller('events/:eventId/holds')
export class HoldsController {
  constructor(private readonly holdsService: HoldsService) {}

  @Post()
  @ApiNotFoundResponse({ description: 'Seats not found for this event' })
  @ApiConflictResponse({ description: 'One or more seats are not available' })
  create(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @CurrentUser() user: AccessTokenPayload,
    @Body() dto: CreateHoldDto,
  ): Promise<Hold> {
    return this.holdsService.create(user.sub, eventId, dto);
  }
}
