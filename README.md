# Codex

A personal library management tool designed to automate book cataloging using AI-powered visual detection and metadata enrichment.

## Overview

Codex streamlines the process of adding books to your collection. By leveraging Vision LLMs and the Open Library API, the tool detects books from images, extracts relevant metadata, and organizes them into a searchable digital library.

## Core Features

- **AI-Powered Detection**: Uses Vision LLMs (Gemini, GPT-4, Claude) to detect and extract titles and authors from shelf photos or cover images.
- **Metadata Enrichment**: Automatically pulls detailed book information, including descriptions, series info, and cover art from Open Library.
- **Library Management**: Maintain a personal digital catalog of your physical books with a clean, searchable interface.
- **Customizable Pipeline**: Configure your preferred AI model and API settings for detection.

## Pipeline Flow

1. **Capture**: Provide an image of a book or bookshelf.
2. **Detect**: AI vision service identifies book titles and authors.
3. **Enrich**: Match detections against Open Library for full metadata.
4. **Catalog**: Save verified book entries to the local digital library.

## Tech Stack

- **Framework**: React Native / Expo
- **State Management**: Zustand
- **AI Integration**: Vision LLMs via configurable API endpoints
- **Data Source**: Open Library API
