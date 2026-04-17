import { Component, OnInit, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TodoService } from './todo.service';
import { Todo } from './todo.model';

interface WeekDay {
  dateStr: string;
  dayName: string;
  dayNum: string;
  isToday: boolean;
  label: string;
}

@Component({
  selector: 'app-root',
  imports: [CommonModule, FormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit, AfterViewInit {
  todos: Todo[] = [];
  newTodoTitle: string = '';
  newTodoTime: string = '';
  
  selectedDate: string = '';
  targetMonth: string = '';
  weekDays: WeekDay[] = [];

  constructor(private todoService: TodoService) {}

  ngOnInit(): void {
    const today = new Date();
    // Fix timezone issues manually extracting the localized Year and Month
    const y = today.getFullYear();
    const m = (today.getMonth() + 1).toString().padStart(2, '0');
    
    this.targetMonth = `${y}-${m}`;
    this.selectedDate = this.formatDateStr(today);
    
    this.generateMonthDays();
    this.loadTodos();
  }

  ngAfterViewInit() {
    this.scrollToSelectedDate();
  }

  generateMonthDays() {
    if (!this.targetMonth) return;
    
    const [yearStr, monthStr] = this.targetMonth.split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10) - 1; // 0-indexed month

    // The 0th day of the NEXT month perfectly correlates to the total days of the CURRENT month!
    const totalDays = new Date(year, month + 1, 0).getDate();
    
    const today = new Date();
    const todayStr = this.formatDateStr(today);

    this.weekDays = Array.from({length: totalDays}).map((_, i) => {
      const d = new Date(year, month, i + 1);
      const dStr = this.formatDateStr(d);
      
      let label = `${d.toLocaleDateString('en-US', { weekday: 'long' })}`;
      if (dStr === todayStr) {
        label = 'Today';
      }

      return {
        dateStr: dStr,
        dayName: d.toLocaleDateString('en-US', { weekday: 'short' }),
        dayNum: d.getDate().toString(),
        isToday: dStr === todayStr,
        label
      };
    });
  }

  onMonthChange() {
    this.generateMonthDays();
    
    // Automatically select a sensible date when shifting months dynamically
    if (!this.selectedDate.startsWith(this.targetMonth)) {
      const todayStr = this.formatDateStr(new Date());
      if (todayStr.startsWith(this.targetMonth)) {
        this.selectedDate = todayStr;
      } else {
        this.selectedDate = `${this.targetMonth}-01`;
      }
    }

    this.scrollToSelectedDate();
  }

  scrollToSelectedDate() {
    setTimeout(() => {
      const activeElement = document.querySelector('.date-bubble.active');
      if (activeElement) {
        activeElement.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }, 100);
  }

  formatDateStr(date: Date): string {
    // Create strict YYYY-MM-DD regardless of offset behaviors
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  selectDate(dateStr: string) {
    this.selectedDate = dateStr;
    this.scrollToSelectedDate();
  }

  // Computed property to only display Todos intended for exactly this visually selected date context
  get visibleTodos(): Todo[] {
    return this.todos.filter(t => {
      if (!t.plannedDate) {
        const todayStr = this.formatDateStr(new Date());
        return this.selectedDate === todayStr;
      }
      return t.plannedDate.startsWith(this.selectedDate);
    });
  }

  get currentDayLabel(): string {
    const active = this.weekDays.find(w => w.dateStr === this.selectedDate);
    return active ? `${active.label}'s Focus` : 'Daily Focus';
  }

  loadTodos(): void {
    this.todoService.getTodos().subscribe((data) => {
      this.todos = data;
    });
  }

  addTodo(): void {
    if (!this.newTodoTitle.trim()) return;

    const newTodo: Todo = {
      title: this.newTodoTitle,
      completed: false
    };

    if (this.newTodoTime) {
      newTodo.plannedDate = `${this.selectedDate}T${this.newTodoTime}:00`;
    } else {
      newTodo.plannedDate = `${this.selectedDate}T12:00:00`;
    }

    this.todoService.createTodo(newTodo).subscribe((todo) => {
      this.todos.push(todo);
      this.newTodoTitle = '';
      this.newTodoTime = '';
    });
  }

  toggleCompletion(todo: Todo): void {
    const updatedTodo = { ...todo, completed: !todo.completed };
    if (todo.id !== undefined) {
      this.todoService.updateTodo(todo.id, updatedTodo).subscribe((res) => {
        const index = this.todos.findIndex(t => t.id === todo.id);
        if (index !== -1) {
          this.todos[index] = res;
        }
      });
    }
  }

  deleteTodo(id: number | undefined): void {
    if (id !== undefined) {
      this.todoService.deleteTodo(id).subscribe(() => {
        this.todos = this.todos.filter(t => t.id !== id);
      });
    }
  }

  openGoogleCalendar(todo: Todo): void {
    if (!todo.plannedDate) return;
    
    const date = new Date(todo.plannedDate);
    const end = new Date(date.getTime() + 60 * 60 * 1000);
    
    const formatStr = (d: Date) => d.toISOString().replace(/-|:|\.\d\d\d/g, "");
    
    const startDateStr = formatStr(date);
    const endDateStr = formatStr(end);
    
    const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(todo.title)}&dates=${startDateStr}/${endDateStr}&details=Planned%20Todo%20Item`;
    window.open(url, '_blank');
  }
}
