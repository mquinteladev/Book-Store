import { Genre } from './genre';

/** A book the store owns. The Open Library fields are fixed once the book is added; only the store details change. */
export interface Book {
  id: string;
  title: string;
  author: string;
  isbn: string | null;
  publishedYear: number | null;
  coverUrl: string | null;
  openLibraryKey: string;
  description: string | null;
  genre: Genre;
  price: number;
  stock: number;
  createdAt: Date;
  updatedAt: Date;
}

/** The fields the store sets and may edit later (the body of an update). */
export interface StoreDetails {
  genre: Genre;
  price: number;
  stock: number;
  description: string | null;
}

/** A catalog result the user picked, plus the store details (the body of an add). */
export interface NewBook extends StoreDetails {
  openLibraryKey: string;
  title: string;
  author: string;
  isbn: string | null;
  publishedYear: number | null;
  coverUrl: string | null;
}
