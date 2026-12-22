import { Dependencies, Injectable } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  DeleteResult,
  FindConditions,
  Repository,
  UpdateResult,
} from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { Org } from './Org.entity';

@Injectable()
@Dependencies(getRepositoryToken(Org))
export class OrgService {
  orgRepository: Repository<Org>;

  constructor(orgRepository: Repository<Org>) {
    this.orgRepository = orgRepository;
  }

  async create(Org: Org, ownerId: number): Promise<Org> {
    return this.orgRepository.save({ ...Org, ownerId });
  }

  async findAll(): Promise<Org[]> {
    return this.orgRepository.find();
  }

  async findOne({
    id,
    where,
  }: {
    id?: string;
    where?: FindConditions<Org>;
  }): Promise<Org> {
    return this.orgRepository.findOne(id, {
      where,
      relations: ['teams', 'championships'],
    });
  }

  async remove(id: string): Promise<DeleteResult> {
    return await this.orgRepository.delete(id);
  }

  async edit(
    id: string,
    payload: QueryDeepPartialEntity<Org>,
  ): Promise<UpdateResult> {
    return await this.orgRepository.update(id, payload);
  }
}
