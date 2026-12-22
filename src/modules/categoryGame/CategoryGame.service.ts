import { Dependencies, Injectable } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  DeleteResult,
  FindConditions,
  Repository,
  UpdateResult,
} from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { CategoryGame } from './CategoryGame.entity';

@Injectable()
@Dependencies(getRepositoryToken(CategoryGame))
export class CategoryGameService {
  CategoryGameRepository: Repository<CategoryGame>;

  constructor(CategoryGameRepository: Repository<CategoryGame>) {
    this.CategoryGameRepository = CategoryGameRepository;
  }

  async create(
    CategoryGame: CategoryGame,
    ownerId: number,
  ): Promise<CategoryGame> {
    return this.CategoryGameRepository.save({ ...CategoryGame, ownerId });
  }

  async findAll(): Promise<CategoryGame[]> {
    return this.CategoryGameRepository.find();
  }

  async findOne({
    id,
    where,
  }: {
    id?: string;
    where?: FindConditions<CategoryGame>;
  }): Promise<CategoryGame> {
    return this.CategoryGameRepository.findOne(id, {
      where,
      relations: ['championships'],
    });
  }

  async remove(id: string): Promise<DeleteResult> {
    return await this.CategoryGameRepository.delete(id);
  }

  async edit(
    id: string,
    payload: QueryDeepPartialEntity<CategoryGame>,
  ): Promise<UpdateResult> {
    return await this.CategoryGameRepository.update(id, payload);
  }
}
