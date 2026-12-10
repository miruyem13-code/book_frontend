export const languageLabels = { uz: 'O‘zbekcha', en: 'English', ru: 'Русский' }

// Authors arrive as [{ id, name, slug }] from the API, already in display order.
export function bookAuthors(book) {
  return (book.authors || []).map((author) => author.name).filter(Boolean).join(', ')
}
