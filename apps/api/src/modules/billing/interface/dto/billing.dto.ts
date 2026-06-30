import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString } from 'class-validator';
import { BillablePlanId } from '../../domain/payment-gateway';

export class SubscribeDto {
  @ApiProperty({ enum: ['STARTER', 'PRO', 'BUSINESS'] })
  @IsString()
  @IsIn(['STARTER', 'PRO', 'BUSINESS'])
  planId!: BillablePlanId;
}
