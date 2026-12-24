# Decision 008: easier registrar upload page

- Two drag-and-drop zones (course catalog, semester timetable), each says "اسحب ملف CSV وأفلته هنا أو اضغط للاختيار"; the zone lights up while dragging ("أفلت الملف هنا") and turns green with the file name once picked. Only `.csv` is accepted on drop.
- "رفع وفحص" is a large, centered button, disabled until both files are added; the result shows as a green (accepted) or red (rejected) box.
- Admin look: the panel has a dark-blue border with a soft halo, a "وضع المسؤول" header + "Admin" chip, a "🛡️ أنت المسؤول" chip next to the page title, and an "مسؤول" badge + blue ring on the user card in the sidebar.
- Why: the registrar should see at once that this page is theirs and that files can be dropped in.
