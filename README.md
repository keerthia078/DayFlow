# ✅ DayFlow – Daily Task Manager

DayFlow is a daily task manager built with **HTML, CSS and plain JavaScript**. It needs no frameworks, server or database. Tasks are stored in the browser with `localStorage`, so they are still there after a refresh.

> College mini-project · Web Technologies

---

## 🚀 How to Run

1. Download or clone this repository.
2. Open `index.html` in any modern browser (Chrome, Edge, Firefox).

That's all. Nothing needs to be installed.

---

## ✨ Features

### Core
- **Add, edit and delete tasks** with title, description, date, time, priority and category
- **Mark tasks complete**, with an animation
- **Views:** Today (includes overdue tasks), Upcoming, All, Completed
- **Categories:** Study, Personal, Work, Health
- **Live search**, a **priority filter** and **sorting** (my order, time, priority, newest)
- **Saving:** data is kept with `localStorage`
- **Responsive design** for mobile, tablet and desktop
- **Undo delete** from the notification message

### Unique
| Feature | Description |
|---|---|
| ⚡ **Smart Quick Add** | Type `Revise maths #study !high @6pm tomorrow ~daily` and DayFlow reads the category, priority, time, date and repeat from the text |
| 🍅 **Pomodoro Focus Timer** | 25-minute focus sessions linked to a task, with 5 and 15 minute breaks. Focus minutes are recorded on the task. |
| 🎯 **Top 3 of the Day** | Pin up to 3 of your most important tasks to the top |
| 🔥 **Streak counter** | Days in a row on which you completed at least one task |
| 📈 **Productivity Score** | Daily score out of 100 (tasks 60 + focus 25 + streak 15) |
| 📊 **Weekly chart** | Bar chart of the last 7 days, drawn on an HTML Canvas with no chart library |
| 🔁 **Recurring tasks** | Daily or weekly tasks. The next copy is created automatically when you complete one. |
| ⏰ **Reminders** | Browser notification when a task's time arrives |
| 🎉 **Celebration** | Confetti when all of today's tasks are done |
| 🖱️ **Drag & drop** | Reorder tasks by dragging them |
| 🌗 **Dark / Light mode** | Remembers your choice |
| 💬 **Daily quote** | A new motivational quote each day |
| 📤 **Export / Import** | Back up your data as a JSON file and restore it |
| ⌨️ **Keyboard shortcuts** | `N` new task · `/` search · `D` theme · `Esc` close |

---

## 📁 Project Structure

```
DayFlow/
├── index.html   → Page structure (sidebar, task view, stats, timer, modal)
├── style.css    → Styling, light/dark themes, animations, responsive layout
├── script.js    → Main logic: tasks, storage, filters, quick add, reminders
├── timer.js     → Pomodoro focus timer
├── stats.js     → Streak, score, weekly chart, category progress
└── README.md    → Project documentation
```

---

## 🧠 How It Works

- **Data model:** each task is a JavaScript object (`id, title, desc, date, time, priority, category, recur, done, pinned, focusMinutes, order …`) kept in an array.
- **Storage:** the array is saved with `localStorage.setItem("dayflow_tasks", JSON.stringify(tasks))` and loaded with `JSON.parse` when the page opens.
- **History:** a second object records how many tasks were completed and how many minutes were focused each day. The streak, score and chart are calculated from it.
- **Rendering:** whenever the data changes, `render()` rebuilds the visible list from the array.
- **Event delegation:** a single click listener handles the buttons on every task.

---

## 🔮 Future Scope
- User login and cloud sync (Firebase or a Node.js backend)
- Sharing tasks with friends or teammates
- Mobile app version (PWA)
- Calendar view

---

## 🛠️ Technologies
HTML5 · CSS3 (Flexbox, Grid, CSS Variables, Animations) · JavaScript (ES6) · Canvas API · Web Notifications API · Web Audio API · localStorage
