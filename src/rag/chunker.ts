import { env } from '../config/env';

export interface TextChunk {
  content: string;
  metadata: Record<string, any>;
}

export function chunkText(text: string, documentId: string): TextChunk[] {
  const chunkSize = env.CHUNK_SIZE;
  const overlap = env.CHUNK_OVERLAP;
  const chunks: TextChunk[] = [];

  // Clean text
  const cleanText = text.replace(/\s+/g, ' ').trim();
  
  // Split by paragraphs first
  const paragraphs = cleanText.split(/\n\s*\n/);
  
  let currentChunk = '';
  let chunkIndex = 0;

  for (const paragraph of paragraphs) {
    if ((currentChunk + paragraph).length > chunkSize && currentChunk.length > 0) {
      chunks.push({
        content: currentChunk.trim(),
        metadata: { documentId, chunkIndex, strategy: 'paragraph' },
      });
      chunkIndex++;
      // Keep overlap
      const words = currentChunk.split(' ');
      const overlapWords = words.slice(-Math.floor(overlap / 5)); // rough word estimate
      currentChunk = overlapWords.join(' ') + ' ' + paragraph;
    } else {
      currentChunk += (currentChunk ? ' ' : '') + paragraph;
    }
  }

  if (currentChunk.trim().length > 50) {
    chunks.push({
      content: currentChunk.trim(),
      metadata: { documentId, chunkIndex, strategy: 'paragraph' },
    });
  }

  // If any chunk is still too large, split by sentences
  const finalChunks: TextChunk[] = [];
  for (const chunk of chunks) {
    if (chunk.content.length > chunkSize * 1.5) {
      const sentences = chunk.content.match(/[^.!?]+[.!?]+/g) || [chunk.content];
      let sentenceChunk = '';
      let sIndex = 0;
      for (const sentence of sentences) {
        if ((sentenceChunk + sentence).length > chunkSize && sentenceChunk.length > 0) {
          finalChunks.push({
            content: sentenceChunk.trim(),
            metadata: { ...chunk.metadata, chunkIndex: sIndex++, strategy: 'sentence' },
          });
          sentenceChunk = sentence;
        } else {
          sentenceChunk += sentence;
        }
      }
      if (sentenceChunk.trim()) {
        finalChunks.push({
          content: sentenceChunk.trim(),
          metadata: { ...chunk.metadata, chunkIndex: sIndex, strategy: 'sentence' },
        });
      }
    } else {
      finalChunks.push(chunk);
    }
  }

  return finalChunks;
}