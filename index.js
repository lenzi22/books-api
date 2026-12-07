
import express from "express";
import "dotenv/config";
import { PrismaClient } from "./generated/prisma/client.ts";
import { PrismaPg } from "@prisma/adapter-pg";

const app = express();
const PORT = 3000;

// PostgreSQL connection
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL
});

const prisma = new PrismaClient({ adapter });

app.use(express.json());

// Validate ID
function isValidId(id) {
  return Number.isInteger(Number(id)) && Number(id) > 0;
}

// CREATE BOOK
app.post("/books", async (req, res) => {
  try {
    const { title, author, genre, pages, isbn } = req.body || {};

    if (
      typeof title !== "string" || !title.trim() ||
      typeof author !== "string" || !author.trim() ||
      !Number.isInteger(pages) || pages <= 0 ||
      typeof isbn !== "string" || !isbn.trim() ||
      (genre !== undefined && genre !== null &&
       typeof genre !== "string")
    ) {
      return res.status(400).json({
        message: "Valid title, author, pages and ISBN are required"
      });
    }

    const book = await prisma.book.create({
      data: {
        title: title.trim(),
        author: author.trim(),
        genre: genre?.trim() || null,
        pages,
        isbn: isbn.trim()
      }
    });

    res.status(201).json(book);

  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({
        message: "A book with this ISBN already exists"
      });
    }

    res.status(500).json({ message: error.message });
  }
});

// GET ALL BOOKS
app.get("/books", async (req, res) => {
  try {
    const { genre, search } = req.query;
    const where = {};

    if (typeof genre === "string") {
      where.genre = genre;
    }

    if (typeof search === "string") {
      where.title = {
        contains: search,
        mode: "insensitive"
      };
    }

    const books = await prisma.book.findMany({
      where,
      orderBy: { createdAt: "desc" }
    });

    res.status(200).json(books);

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET ONE BOOK
app.get("/books/:id", async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid book ID"
      });
    }

    const book = await prisma.book.findUnique({
      where: { id: Number(req.params.id) }
    });

    if (!book) {
      return res.status(404).json({
        message: "Book not found"
      });
    }

    res.status(200).json(book);

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// UPDATE BOOK
app.put("/books/:id", async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid book ID"
      });
    }

    const updates = req.body || {};

    const allowedFields = [
      "title",
      "author",
      "genre",
      "pages",
      "isbn",
      "available"
    ];

    const fields = Object.keys(updates);

    if (
      fields.length === 0 ||
      fields.some(field => !allowedFields.includes(field))
    ) {
      return res.status(400).json({
        message: "Provide valid fields to update"
      });
    }

    if (
      updates.title !== undefined &&
      (typeof updates.title !== "string" || !updates.title.trim())
    ) {
      return res.status(400).json({ message: "Invalid title" });
    }

    if (
      updates.author !== undefined &&
      (typeof updates.author !== "string" || !updates.author.trim())
    ) {
      return res.status(400).json({ message: "Invalid author" });
    }

    if (
      updates.pages !== undefined &&
      (!Number.isInteger(updates.pages) || updates.pages <= 0)
    ) {
      return res.status(400).json({ message: "Invalid pages" });
    }

    if (
      updates.isbn !== undefined &&
      (typeof updates.isbn !== "string" || !updates.isbn.trim())
    ) {
      return res.status(400).json({ message: "Invalid ISBN" });
    }

    if (
      updates.available !== undefined &&
      typeof updates.available !== "boolean"
    ) {
      return res.status(400).json({
        message: "Available must be true or false"
      });
    }

    if (
      updates.genre !== undefined &&
      updates.genre !== null &&
      typeof updates.genre !== "string"
    ) {
      return res.status(400).json({ message: "Invalid genre" });
    }

    const data = { ...updates };

    if (data.title !== undefined) data.title = data.title.trim();
    if (data.author !== undefined) data.author = data.author.trim();
    if (data.isbn !== undefined) data.isbn = data.isbn.trim();

    if (data.genre !== undefined && data.genre !== null) {
      data.genre = data.genre.trim() || null;
    }

    const book = await prisma.book.update({
      where: { id: Number(req.params.id) },
      data
    });

    res.status(200).json(book);

  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ message: "Book not found" });
    }

    if (error.code === "P2002") {
      return res.status(409).json({
        message: "A book with this ISBN already exists"
      });
    }

    res.status(500).json({ message: error.message });
  }
});

// DELETE BOOK
app.delete("/books/:id", async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid book ID"
      });
    }

    await prisma.book.delete({
      where: { id: Number(req.params.id) }
    });

    res.status(204).send();

  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({
        message: "Book not found"
      });
    }

    res.status(500).json({ message: error.message });
  }
});

// UNKNOWN ROUTES
app.use((req, res) => {
  res.status(404).json({
    message: "Route not found"
  });
});

// START SERVER
async function startServer() {
  try {
    await prisma.$connect();

    app.listen(PORT, () => {
      console.log(`Books API running at http://localhost:${PORT}`);
    });

  } catch (error) {
    console.error("Failed to start server:", error.message);
    await prisma.$disconnect();
    process.exit(1);
  }
}

startServer();
