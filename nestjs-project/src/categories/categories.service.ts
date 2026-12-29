import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CategoryNotFoundException } from '../common/exceptions/domain.exception';
import { Category } from './entities/category.entity';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
  ) {}

  async findAll(): Promise<Category[]> {
    return this.categories.find({ order: { name: 'ASC' } });
  }

  async findBySlug(slug: string): Promise<Category | null> {
    return this.categories.findOne({ where: { slug } });
  }

  /** Category for `slug`, or `CATEGORY_NOT_FOUND` (404) — read-route filters (phase-07 TD-02). */
  async findBySlugOrFail(slug: string): Promise<Category> {
    const category = await this.findBySlug(slug);
    if (!category) throw new CategoryNotFoundException();
    return category;
  }
}
