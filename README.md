# Daily Planner App

A modern, interactive web application built to bring structure and aesthetics to everyday routines. It combines a soft
pastel visual style with a highly optimized, vanilla JavaScript engine to manage daily productivity tools.

![Daily Planner Preview](assets/img/daily-planner-screenshot.png)

---

### Architecture & State Management

The application relies entirely on browser local storage for long term data persistence. It tracks tasks, habits and
moods inside a centralized weekly data object. The state management system updates the currently selected day and week
offsets seamlessly without full page reloads.

---

### Recurring Logic

Users can create habits and tasks that repeat once, for the entire current week, or every day for the next year. The
internal logic assigns a shared group ID to these recurring items, so a text edit or deletion of a single instance
updates the entire connected series across the database.

---

### Dynamic Timeline

The weekly calendar view is generated dynamically and always forces Monday as the starting point of the layout. Day
selection updates the Document Object Model instantly to clear old logs and fetch the specific tasks, notes and
appointments for that exact date.

---

### Optimized Text Inputs

The notes and reminder text areas feature a debounce mechanism that waits for a short pause in user activity to save
data to memory. The system forces an immediate save if the user switches tabs, minimizes the browser or clicks away,
which provides clear visual feedback through dynamic CSS classes.

---

### Smart Appointments & Tasks

Appointments are automatically sorted chronologically via locale string comparison before they display on the screen.
Tasks are dynamically divided into pending and completed sections, with inline edit capabilities that replace static
text with focused input fields directly inside the list.

---

### Interactive Mood Tracker

The mood tracker leverages the native HTML5 Drag and Drop API so users can rearrange their custom emojis interactively.
New emoji additions rely on the modern Intl.Segmenter API to handle complex graphemes perfectly as single characters.

---

### External APIs

The app fetches daily inspirational quotes from an external API and utilizes an AbortController to cancel redundant
network requests when users switch days rapidly.

---

### Tech Stack

This project is built with clean, vanilla web technologies. It relies on HTML5 for semantic structure, modern CSS3 for
the responsive layout and custom properties and pure JavaScript for the interactive logic and DOM manipulation.

---

### Getting Started

1. Clone this repository to your local machine.
2. Navigate into the project directory.
3. Open the index.html file in your preferred web browser to launch the application.

---