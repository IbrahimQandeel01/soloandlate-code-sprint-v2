# Decision 010: attach the plan inside the chat, lock the courses page

- **Courses page locked until a plan exists**: the sidebar item stays clickable but greyed, with a 🔒 and the line "ارفع خطتك أولاً" under it (no hidden tooltip). Opening it shows a clear empty state: Cloudee, "🔒 ارفع خطتك أولاً", why it's needed, and an "ارفع خطتي الآن" button that opens the file picker directly.
- **Plan upload never leaves the chat**: 📎 in the composer, the "أرفق خطتك" chip, and a new "أرفق خطتي هنا" button on the "need plan" reply all open the file picker in place. Drag-and-drop onto the chat works too. The file shows as a message, then the name-hiding step (images) and the review table appear as Cloudee's reply. After "تأكيد البيانات", Cloudee sums up the plan (GPA, hours, max load) and **re-sends the question that was waiting**, so the student gets the schedule with no extra step.
- The footer under the composer says "📄 خطتك مرفقة ✓" once a plan is saved.
- Why: the old flow jumped to another page and made the student ask again (context switch + lost question). Same look, fewer steps, nothing new to learn (works like attaching a file in any chat app).
