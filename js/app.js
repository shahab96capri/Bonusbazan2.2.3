
        // تعریف متغیرهای global
        let entries = [];
        // Date used when ADDING an entry (changed only by the date picker / "today" button)
        let selectedYear = 1405;
        let selectedMonth = 1;
        let selectedDay = 1;
        // Month shown in Reports and Goals (independent from the entry date)
        let viewYear = 1405;
        let viewMonth = 1;
        let currency = 'dollar';
        let theme = 'gray';
        let chartInstance = null;
        let goalChartInstance = null;
        let settingsModal;
        let reportsModal;
        let goalsModal;
        let exportModal;
        let calendarYear = 1405;
        let calendarMonth = 1;
        let goals = {};
        let darkMode = false;
        
        // نرخ تبدیل ارز
        const EXCHANGE_RATE = 100000; // 1 دلار = 100,000 تومان
        
        // Persian month names
        const persianMonths = [
            'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
            'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'
        ];

        // Jalali helpers live in js/jalali.js (global `Jalali`, built on jalaali-js)
        function dateToJalaliString(d) {
            return Jalali.dateToString(d);
        }

        // دریافت تاریخ شمسی جاری
        function getCurrentJalaliDate() {
            const today = new Date();
            return dateToJalaliString(today);
        }

        // ---- Safe localStorage helpers (private mode / quota errors must not break the app)
        function safeSet(key, value) {
            try { localStorage.setItem(key, value); } catch (e) { console.error('Storage error:', e); }
        }

        // ---- Accept Persian / Arabic digits and separators typed on Iranian keyboards
        function normalizeDigits(str) {
            return String(str)
                .replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x06F0))
                .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x0660))
                .replace(/[٬,،\s]/g, '')
                .replace(/[٫]/g, '.');
        }

        function parseAmount(str) {
            const v = parseFloat(normalizeDigits(str));
            return Number.isFinite(v) ? v : NaN;
        }

        // نمایش پیام
        function showNotification(title, message, type = 'info') {
            const notificationContainer = document.getElementById('notification-container');
            if (!notificationContainer) return;
            
            const notification = document.createElement('div');
            notification.className = 'notification';
            
            let icon = 'fas fa-info-circle';
            if (type === 'success') icon = 'fas fa-check-circle';
            if (type === 'warning') icon = 'fas fa-exclamation-triangle';
            if (type === 'record') icon = 'fas fa-trophy';
            if (type === 'goal') icon = 'fas fa-bullseye';
            
            const iconEl = document.createElement('i');
            iconEl.className = icon;
            const content = document.createElement('div');
            content.className = 'notification-content';
            const titleEl = document.createElement('div');
            titleEl.className = 'notification-title';
            titleEl.textContent = title;
            const msgEl = document.createElement('div');
            msgEl.className = 'notification-message';
            msgEl.textContent = message;
            content.append(titleEl, msgEl);
            notification.append(iconEl, content);
            
            notification.addEventListener('click', function() {
                this.remove();
            });
            
            notificationContainer.appendChild(notification);
            
            // حذف خودکار پس از 5 ثانیه
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.remove();
                }
            }, 5000);
        }

        // بررسی رکوردها
        function checkRecords(newEntry) {
            const entryDate = newEntry.date;
            const entryAmount = convertToCurrentCurrency(newEntry.amount, newEntry.currency);
            
            // بررسی اولین درآمد روز
            const isFirstIncomeOfDay = !entries.some(entry => 
                entry.date === entryDate && entry.id !== newEntry.id
            );
            
            // بررسی بالاترین مبلغ (تمام entries به جز جدیدترین)
            const isHighestAmount = !entries.some(entry => 
                convertToCurrentCurrency(entry.amount, entry.currency) > entryAmount && entry.id !== newEntry.id
            );
            
            // نمایش پیام‌های مناسب با تاخیر برای جلوگیری از تداخل
            setTimeout(() => {
                if (isFirstIncomeOfDay && isHighestAmount) {
                    showNotification('تبریک! 🎉', 'اولین درآمد روزت رو ثبت کردی و رکورد زدی آفرین!', 'record');
                } else if (isFirstIncomeOfDay) {
                    showNotification('تبریک! 🎉', 'اولین درآمد روزت رو ثبت کردی', 'success');
                } else if (isHighestAmount) {
                    showNotification('آفرین! 🏆', 'اوه! رکورد زدی آفرین', 'record');
                } else {
                    showNotification('موفقیت آمیز ✅', 'مورد جدید با موفقیت اضافه شد', 'success');
                }
            }, 100);
        }

        // خروجی اکسل به انگلیسی
        function exportToExcel() {
            if (entries.length === 0) {
                showNotification('Error', 'No data available for export', 'warning');
                return;
            }
            
            // CSV with numeric amount column (Excel-friendly) + Gregorian date for sorting
            const sorted = [...entries].sort((x, y) => Jalali.sortKey(x.date) - Jalali.sortKey(y.date));
            let csvContent = "Date (Jalali),Date (Gregorian),Amount,Currency\n";

            sorted.forEach(entry => {
                const p = Jalali.parse(entry.date);
                const g = p ? Jalali.toGregorian(p[0], p[1], p[2]) : null;
                const greg = g ? `${g[0]}-${String(g[1]).padStart(2, '0')}-${String(g[2]).padStart(2, '0')}` : '';
                csvContent += `${entry.date},${greg},${entry.amount},${entry.currency === 'toman' ? 'Toman' : 'USD'}\n`;
            });

            // ایجاد فایل و دانلود
            const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement('a');
            const url = URL.createObjectURL(blob);
            
            link.setAttribute('href', url);
            link.setAttribute('download', `income-${dateToJalaliString(new Date())}.csv`);
            link.style.visibility = 'hidden';
            
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            
            showNotification('Export Successful', 'CSV file downloaded successfully', 'success');
        }

        // مدیریت منوی همبرگری
        function initHamburgerMenu() {
            const hamburgerMenu = document.getElementById('hamburger-menu');
            const sideMenu = document.getElementById('side-menu');
            const closeMenu = document.getElementById('close-menu');
            const menuOverlay = document.getElementById('menu-overlay');
            const menuReports = document.getElementById('menu-reports');
            const menuGoals = document.getElementById('menu-goals');
            const menuExport = document.getElementById('menu-export');
            const menuSettings = document.getElementById('menu-settings');
            const menuAbout = document.getElementById('menu-about');
            
            if (!hamburgerMenu || !sideMenu) return;
            
            // اضافه کردن event listener برای hamburger menu
            const openSideMenu = function() {
                sideMenu.classList.add('active');
                menuOverlay.style.display = 'block';
            };
            hamburgerMenu.addEventListener('click', openSideMenu);
            hamburgerMenu.addEventListener('keydown', function(e) {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSideMenu(); }
            });
            
            // بستن منو
            function closeSideMenu() {
                sideMenu.classList.remove('active');
                menuOverlay.style.display = 'none';
            }
            
            if (closeMenu) {
                closeMenu.addEventListener('click', closeSideMenu);
            }
            
            if (menuOverlay) {
                menuOverlay.addEventListener('click', closeSideMenu);
            }
            
            // منوی گزارش‌ها
            if (menuReports) {
                menuReports.addEventListener('click', function() {
                    closeSideMenu();
                    if (reportsModal) {
                        // تنظیم تاریخ به ماه جاری شمسی
                        setCurrentJalaliDate();
                        reportsModal.style.display = 'flex';
                        updateReports();
                        initSwipeForReports();
                    }
                });
            }
            
            // منوی هدف‌گذاری
            if (menuGoals) {
                menuGoals.addEventListener('click', function() {
                    closeSideMenu();
                    if (goalsModal) {
                        goalsModal.style.display = 'flex';
                        updateGoals();
                    }
                });
            }
            
            // منوی Export
            if (menuExport) {
                menuExport.addEventListener('click', function() {
                    closeSideMenu();
                    if (exportModal) {
                        exportModal.style.display = 'flex';
                    }
                });
            }
            
            // منوی تنظیمات
            if (menuSettings) {
                menuSettings.addEventListener('click', function() {
                    closeSideMenu();
                    if (settingsModal) {
                        settingsModal.style.display = 'flex';
                        // به‌روزرسانی وضعیت حالت دارک در تنظیمات
                        updateDarkModeToggle();
                    }
                });
            }
            
            // درباره برنامه
            if (menuAbout) {
                menuAbout.addEventListener('click', function() {
                    closeSideMenu();
                    showNotification('درباره برنامه', 'درآمد روزانه - نسخه ۲.۲.۳\nتوسعه داده شده توسط بونوس بازان', 'info');
                });
            }
        }

        // مدیریت سوایپ برای گزارش‌ها
        let reportsSwipeBound = false;
        function initSwipeForReports() {
            const reportsContainer = document.querySelector('.reports-container');
            if (!reportsContainer || reportsSwipeBound) return; // bind only once (was re-bound on every open)
            reportsSwipeBound = true;
            
            let touchStartX = 0;
            let touchEndX = 0;
            
            reportsContainer.addEventListener('touchstart', function(e) {
                touchStartX = e.changedTouches[0].screenX;
            }, false);
            
            reportsContainer.addEventListener('touchend', function(e) {
                touchEndX = e.changedTouches[0].screenX;
                handleSwipeForReports();
            }, false);
            
            function handleSwipeForReports() {
                const swipeThreshold = 50;
                
                if (touchEndX < touchStartX - swipeThreshold) {
                    // سوایپ به چپ
                    const monthlyReportElement = document.getElementById('monthly-report');
                    if (monthlyReportElement.style.display !== 'none') {
                        // گزارش ماهانه - ماه بعد
                        viewMonth++;
                        if (viewMonth > 12) {
                            viewMonth = 1;
                            viewYear++;
                        }
                        updateReports();
                    } else {
                        // گزارش سالانه - سال بعد
                        viewYear++;
                        updateYearlyChart();
                    }
                }
                
                if (touchEndX > touchStartX + swipeThreshold) {
                    // سوایپ به راست
                    const monthlyReportElement = document.getElementById('monthly-report');
                    if (monthlyReportElement.style.display !== 'none') {
                        // گزارش ماهانه - ماه قبل
                        viewMonth--;
                        if (viewMonth < 1) {
                            viewMonth = 12;
                            viewYear--;
                        }
                        updateReports();
                    } else {
                        // گزارش سالانه - سال قبل
                        viewYear--;
                        updateYearlyChart();
                    }
                }
            }
        }

        // مدیریت پیام خوش‌آمدگویی
        function initWelcomeMessage() {
            const welcomeMessage = document.getElementById('welcome-message');
            if (!welcomeMessage) return;

            const dismiss = () => {
                if (welcomeMessage.parentNode) welcomeMessage.remove();
            };
            welcomeMessage.addEventListener('click', dismiss);
            welcomeMessage.addEventListener('animationend', function (e) {
                if (e.animationName === 'fadeOut') dismiss();
            });
            setTimeout(dismiss, 2000); // safety net if animations are disabled
        }

        // ایجاد تقویم دو ماهه عمودی
        function generateTwoMonthCalendar() {
            const calendarGrid = document.getElementById('calendar-grid');
            
            if (!calendarGrid) return;
            
            // پاک کردن تقویم فعلی
            calendarGrid.innerHTML = '';
            
            // Weekday header (Saturday first), repeated inside each month block
            const weekdaysHtml = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج']
                .map(w => `<div>${w}</div>`).join('');

            // Days that have income / today, computed once instead of per cell
            const incomeDates = new Set(entries.map(e => e.date));
            const todayString = dateToJalaliString(new Date());

            // تولید دو ماه
            for (let monthOffset = 0; monthOffset < 2; monthOffset++) {
                const currentMonth = calendarMonth + monthOffset > 12 ? 
                    calendarMonth + monthOffset - 12 : calendarMonth + monthOffset;
                const currentYear = calendarMonth + monthOffset > 12 ? 
                    calendarYear + 1 : calendarYear;
                
                // ایجاد کانتینر برای هر ماه
                const monthContainer = document.createElement('div');
                monthContainer.className = 'month-container';
                monthContainer.innerHTML = `
                    <div class="calendar-month-title">
                        ${persianMonths[currentMonth - 1]} ${currentYear}
                    </div>
                    <div class="calendar-weekdays">${weekdaysHtml}</div>
                    <div class="calendar-days-grid" id="calendar-${monthOffset}">
                        <!-- روزهای این ماه -->
                    </div>
                `;
                
                calendarGrid.appendChild(monthContainer);
                
                // تولید روزهای این ماه
                generateSingleMonth(currentYear, currentMonth, monthOffset, incomeDates, todayString);
            }
        }

        function generateSingleMonth(year, month, monthIndex, incomeDates, todayString) {
            const daysGrid = document.getElementById(`calendar-${monthIndex}`);
            if (!daysGrid) return;
            
            // محاسبه اولین روز ماه
            const firstDay = getFirstDayOfMonth(year, month);
            
            // اضافه کردن خانه‌های خالی قبل از اولین روز ماه
            for (let i = 0; i < firstDay; i++) {
                const emptyDay = document.createElement('div');
                emptyDay.className = 'calendar-day empty';
                daysGrid.appendChild(emptyDay);
            }
            
            // محاسبه تعداد روزهای ماه
            const daysInMonth = getDaysInMonth(year, month);
            
            // اضافه کردن روزهای ماه
            for (let day = 1; day <= daysInMonth; day++) {
                const dayElement = document.createElement('div');
                dayElement.className = 'calendar-day';
                dayElement.setAttribute('role', 'gridcell');
                dayElement.textContent = day;
                
                // بررسی آیا این روز درآمد دارد یا نه
                const dateString = `${year}/${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}`;
                const hasIncome = incomeDates.has(dateString);
                
                if (hasIncome) {
                    dayElement.classList.add('has-income');
                } else {
                    dayElement.classList.add('no-income');
                }
                
                // بررسی آیا امروز است
                if (dateString === todayString) {
                    dayElement.classList.add('today');
                }
                
                daysGrid.appendChild(dayElement);
            }
        }

        // محاسبه اولین روز ماه شمسی (week starts on Saturday)
        function getFirstDayOfMonth(year, month) {
            return Jalali.firstWeekdayOffset(year, month);
        }

        // محاسبه تعداد روزهای ماه
        function getDaysInMonth(year, month) {
            return Jalali.daysInMonth(year, month);
        }

        // محاسبه درصد تغییرات نسبت به ماه قبل
        function calculateMonthComparison() {
            const currentMonthEntries = entries.filter(entry => {
                const [entryYear, entryMonth] = entry.date.split('/').map(Number);
                return entryMonth === viewMonth && entryYear === viewYear;
            });
            
            const prevMonth = viewMonth === 1 ? 12 : viewMonth - 1;
            const prevYear = viewMonth === 1 ? viewYear - 1 : viewYear;
            
            const prevMonthEntries = entries.filter(entry => {
                const [entryYear, entryMonth] = entry.date.split('/').map(Number);
                return entryMonth === prevMonth && entryYear === prevYear;
            });
            
            // محاسبه مجموع ماه جاری با تبدیل ارز
            const currentMonthTotal = currentMonthEntries.reduce((sum, entry) => {
                let amount = convertToCurrentCurrency(entry.amount, entry.currency);
                return sum + amount;
            }, 0);
            
            // محاسبه مجموع ماه قبل با تبدیل ارز
            const prevMonthTotal = prevMonthEntries.reduce((sum, entry) => {
                let amount = convertToCurrentCurrency(entry.amount, entry.currency);
                return sum + amount;
            }, 0);
            
            // اگر ماه قبل صفر بود، نیازی به مقایسه نیست
            if (prevMonthTotal === 0 || currentMonthTotal === 0) {
                return null;
            }
            
            // محاسبه درصد تغییرات
            const changePercent = ((currentMonthTotal - prevMonthTotal) / prevMonthTotal) * 100;
            return changePercent;
        }

        // تبدیل مبلغ به واحد پول جاری
        function convertToCurrentCurrency(amount, originalCurrency) {
            if (originalCurrency === currency) {
                return amount;
            }
            
            if (currency === 'toman') {
                // تبدیل از دلار به تومان
                return amount * EXCHANGE_RATE;
            } else {
                // تبدیل از تومان به دلار
                return amount / EXCHANGE_RATE;
            }
        }

        // به‌روزرسانی بخش هدف‌گذاری
        function updateGoals() {
            const goalMonthElement = document.getElementById('goal-month');
            const goalDisplay = document.getElementById('goal-display');
            const goalAmountElement = document.getElementById('goal-amount');
            const goalDateElement = document.getElementById('goal-date');
            const goalProgressContainer = document.getElementById('goal-progress-container');
            const goalAchievement = document.getElementById('goal-achievement');
            
            if (goalMonthElement) {
                goalMonthElement.textContent = `${persianMonths[viewMonth - 1]} ${viewYear}`;
            }
            
            // بررسی وجود هدف برای ماه جاری
            const goalKey = `${viewYear}-${viewMonth}`;
            const goal = goals[goalKey];
            
            if (goal) {
                // نمایش هدف موجود با تبدیل ارز
                const displayAmount = convertToCurrentCurrency(goal.amount, goal.currency);
                goalAmountElement.textContent = formatCurrency(displayAmount);
                goalDateElement.textContent = `هدف تعیین شده در ${goal.setDate}`;
                
                // محاسبه پیشرفت
                const currentMonthEntries = entries.filter(entry => {
                    const [entryYear, entryMonth] = entry.date.split('/').map(Number);
                    return entryMonth === viewMonth && entryYear === viewYear;
                });
                
                let currentMonthTotal = currentMonthEntries.reduce((sum, entry) => {
                    let amount = convertToCurrentCurrency(entry.amount, entry.currency);
                    return sum + amount;
                }, 0);
                
                const progressPercent = Math.min((currentMonthTotal / displayAmount) * 100, 100);
                const progressPercentRounded = Math.round(progressPercent);
                
                // نمایش پیام دستیابی به هدف
                if (progressPercent >= 100) {
                    goalAchievement.style.display = 'block';
                } else {
                    goalAchievement.style.display = 'none';
                }
                
                // نمایش بخش پیشرفت
                goalProgressContainer.style.display = 'block';
                
                // به‌روزرسانی نمودار دایره‌ای با درصد در مرکز
                updateGoalChart(currentMonthTotal, displayAmount, progressPercentRounded);
            } else {
                // عدم وجود هدف
                goalAmountElement.textContent = 'هدف تعیین نشده';
                goalDateElement.textContent = 'برای تعیین هدف، روی دکمه ویرایش کلیک کنید';
                goalProgressContainer.style.display = 'none';
            }
        }

        // به‌روزرسانی نمودار دایره‌ای هدف
        function updateGoalChart(currentAmount, goalAmount, progressPercent) {
            const goalChartCanvas = document.getElementById('goal-chart');
            if (!goalChartCanvas) return;
            
            const ctx = goalChartCanvas.getContext('2d');
            
            // نابود کردن نمودار قبلی اگر وجود دارد
            if (goalChartInstance) {
                goalChartInstance.destroy();
            }
            
            const progressPercentValue = Math.min((currentAmount / goalAmount) * 100, 100);
            const remainingPercent = 100 - progressPercentValue;
            
            // ثبت پلاگین برای نمایش متن در مرکز
            const centerTextPlugin = {
                id: 'centerText',
                afterDraw: (chart) => {
                    const { ctx, chartArea: { left, right, top, bottom } } = chart;
                    ctx.save();
                    ctx.font = 'bold 16px Vazirmatn, sans-serif';
                    ctx.fillStyle = '#607D8B';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(`${progressPercent}%`, (left + right) / 2, (top + bottom) / 2);
                    ctx.restore();
                }
            };
            
            goalChartInstance = new Chart(ctx, {
                type: 'doughnut',
                data: {
                    labels: ['پیشرفت', 'باقی‌مانده'],
                    datasets: [{
                        data: [progressPercentValue, remainingPercent],
                        backgroundColor: [
                            'rgba(76, 175, 80, 0.8)',
                            'rgba(189, 189, 189, 0.3)'
                        ],
                        borderColor: [
                            'rgba(76, 175, 80, 1)',
                            'rgba(189, 189, 189, 1)'
                        ],
                        borderWidth: 1,
                        borderRadius: progressPercentValue === 100 ? 0 : 5,
                        borderAlign: 'inner'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '70%',
                    plugins: {
                        legend: {
                            position: 'bottom',
                            rtl: true,
                            labels: {
                                usePointStyle: true,
                                padding: 20,
                                font: {
                                    family: 'Vazirmatn, sans-serif'
                                }
                            }
                        },
                        tooltip: {
                            callbacks: {
                                label: function(context) {
                                    const label = context.label || '';
                                    const value = context.parsed;
                                    return `${label}: ${value.toFixed(1)}%`;
                                }
                            }
                        }
                    },
                    animation: {
                        animateScale: true,
                        animateRotate: true
                    }
                },
                plugins: [centerTextPlugin]
            });
        }

        // ذخیره هدف
        function saveGoal() {
            const goalInput = document.getElementById('goal-input');
            const goalValue = parseAmount(goalInput.value);
            
            if (isNaN(goalValue) || goalValue <= 0) {
                showNotification('خطا', 'لطفاً مبلغ هدف معتبر وارد کنید', 'warning');
                return;
            }
            
            const goalKey = `${viewYear}-${viewMonth}`;
            const today = new Date();
            const jalaliDate = dateToJalaliString(today);
            
            goals[goalKey] = {
                amount: goalValue,
                currency: currency,
                setDate: jalaliDate
            };
            
            // ذخیره در localStorage
            try {
                localStorage.setItem('incomeGoals', JSON.stringify(goals));
            } catch (e) {
                console.error('Error saving goals:', e);
            }
            
            // به‌روزرسانی نمایش
            updateGoals();
            
            // مخفی کردن فرم ورود
            const goalInputContainer = document.getElementById('goal-input-container');
            goalInputContainer.classList.remove('active');
            
            // نمایش پیام موفقیت
            showNotification('هدف ذخیره شد', `هدف ${formatCurrency(goalValue)} برای این ماه تعیین شد`, 'goal');
            
            // پاک کردن فیلد ورودی
            goalInput.value = '';
        }

        // Format currency based on selected currency
        function formatCurrency(amount, curr = currency) {
            if (curr === 'dollar') {
                const rounded = Math.round(amount * 100) / 100;
                return `$${rounded.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
            } else {
                // Format with commas for thousands
                return `${Math.round(amount).toLocaleString('fa-IR')} تومان`;
            }
        }

        // مدیریت سوایپ برای تقویم
        function initSwipeForCalendar() {
            const calendarContainer = document.querySelector('.calendar-container');
            if (!calendarContainer) return;
            
            let touchStartX = 0;
            let touchEndX = 0;
            
            calendarContainer.addEventListener('touchstart', function(e) {
                touchStartX = e.changedTouches[0].screenX;
            }, false);
            
            calendarContainer.addEventListener('touchend', function(e) {
                touchEndX = e.changedTouches[0].screenX;
                handleSwipe();
            }, false);
            
            function handleSwipe() {
                const swipeThreshold = 50; // حداقل فاصله برای تشخیص سوایپ
                
                if (touchEndX < touchStartX - swipeThreshold) {
                    // سوایپ به چپ - ماه بعد
                    calendarMonth++;
                    if (calendarMonth > 12) {
                        calendarMonth = 1;
                        calendarYear++;
                    }
                    generateTwoMonthCalendar();
                }
                
                if (touchEndX > touchStartX + swipeThreshold) {
                    // سوایپ به راست - ماه قبل
                    calendarMonth--;
                    if (calendarMonth < 1) {
                        calendarMonth = 12;
                        calendarYear--;
                    }
                    generateTwoMonthCalendar();
                }
            }
        }

        // تبدیل تاریخ شمسی به میلادی برای مرتب‌سازی
        function convertJalaliToGregorian(jalaliDate) {
            const [year, month, day] = jalaliDate.split('/').map(Number);
            const gregorian = Jalali.toGregorian(year, month, day);
            return new Date(gregorian[0], gregorian[1] - 1, gregorian[2]);
        }

        // مدیریت حالت دارک
        function toggleDarkMode() {
            const darkModeToggle = document.getElementById('dark-mode-toggle');
            const darkModeStatus = document.getElementById('dark-mode-status');
            
            if (darkModeToggle) {
                darkMode = darkModeToggle.checked;
                
                // اعمال حالت دارک به بدنه
                if (darkMode) {
                    document.body.classList.add('dark-mode');
                    if (darkModeStatus) darkModeStatus.textContent = 'فعال';
                } else {
                    document.body.classList.remove('dark-mode');
                    if (darkModeStatus) darkModeStatus.textContent = 'غیرفعال';
                }
                
                // ذخیره در localStorage
                try {
                    localStorage.setItem('darkMode', darkMode);
                } catch (e) {
                    console.error('Error saving dark mode preference:', e);
                }
            }
        }

        // به‌روزرسانی وضعیت حالت دارک در تنظیمات
        function updateDarkModeToggle() {
            const darkModeToggle = document.getElementById('dark-mode-toggle');
            const darkModeStatus = document.getElementById('dark-mode-status');
            
            if (darkModeToggle) {
                darkModeToggle.checked = darkMode;
                
                if (darkModeStatus) {
                    darkModeStatus.textContent = darkMode ? 'فعال' : 'غیرفعال';
                }
            }
        }

        // تنظیم تاریخ شمسی جاری برای گزارشات
        function setCurrentJalaliDate() {
            const currentJalali = getCurrentJalaliDate();
            const [year, month] = currentJalali.split('/').map(Number);
            
            viewYear = year;
            viewMonth = month;
        }

        document.addEventListener('DOMContentLoaded', function() {
            // DOM Elements
            const dateInput = document.getElementById('date-input');
            const todayBtn = document.getElementById('today-btn');
            const amountInput = document.getElementById('amount-input');
            const addBtn = document.getElementById('add-btn');
            const entriesList = document.getElementById('entries-list');
            const emptyState = document.getElementById('empty-state');
            const totalAmount = document.getElementById('total-amount');
            const datePickerModal = document.getElementById('date-picker-modal');
            const closeDatePicker = document.getElementById('close-date-picker');
            const cancelDatePicker = document.getElementById('cancel-date-picker');
            const confirmDatePicker = document.getElementById('confirm-date-picker');
            const yearSelect = document.getElementById('year-select');
            const monthSelect = document.getElementById('month-select');
            const daySelect = document.getElementById('day-select');
            const tabs = document.querySelectorAll('.tab');
            const tabContents = document.querySelectorAll('.tab-content');
            const currencySelect = document.getElementById('currency-select');
            const prevMonthReport = document.getElementById('prev-month');
            const nextMonthReport = document.getElementById('next-month');
            const currentMonthReport = document.getElementById('current-month');
            const reportsList = document.getElementById('reports-list');
            const monthTotal = document.getElementById('month-total');
            const monthComparison = document.getElementById('month-comparison');
            settingsModal = document.getElementById('settings-modal');
            reportsModal = document.getElementById('reports-modal');
            goalsModal = document.getElementById('goals-modal');
            exportModal = document.getElementById('export-modal');
            const closeSettings = document.getElementById('close-settings');
            const closeReports = document.getElementById('close-reports');
            const closeGoals = document.getElementById('close-goals');
            const closeExport = document.getElementById('close-export');
            const reportTypes = document.querySelectorAll('.report-type');
            const monthlyReport = document.getElementById('monthly-report');
            const yearlyReport = document.getElementById('yearly-report');
            const prevYear = document.getElementById('prev-year');
            const nextYear = document.getElementById('next-year');
            const currentYear = document.getElementById('current-year');
            const yearlyChart = document.getElementById('yearly-chart');
            const themeOptions = document.querySelectorAll('.theme-option');
            const appIcon = document.getElementById('app-icon');
            const exportBtn = document.getElementById('export-btn');
            const darkModeToggle = document.getElementById('dark-mode-toggle');
            
            // Elements for goals
            const prevGoalMonth = document.getElementById('prev-goal-month');
            const nextGoalMonth = document.getElementById('next-goal-month');
            const goalMonth = document.getElementById('goal-month');
            const goalEditBtn = document.getElementById('goal-edit-btn');
            const goalInputContainer = document.getElementById('goal-input-container');
            const goalInput = document.getElementById('goal-input');
            const goalSaveBtn = document.getElementById('goal-save-btn');
            const goalCancelBtn = document.getElementById('goal-cancel-btn');
            
            // Initialize the app
            function initApp() {
                // بارگذاری داده‌ها از localStorage
                try {
                    const storedEntries = localStorage.getItem('incomeEntries');
                    const parsed = storedEntries ? JSON.parse(storedEntries) : [];
                    entries = Array.isArray(parsed) ? parsed.filter(e =>
                        e && Jalali.parse(e.date) && Number.isFinite(e.amount) && e.amount > 0
                    ).map(e => ({ ...e, currency: e.currency === 'toman' ? 'toman' : 'dollar' })) : [];
                    
                    const storedGoals = localStorage.getItem('incomeGoals');
                    goals = storedGoals ? JSON.parse(storedGoals) : {};
                    
                    // بارگذاری حالت دارک
                    const storedDarkMode = localStorage.getItem('darkMode');
                    darkMode = storedDarkMode === 'true';
                } catch (e) {
                    console.error('Error loading data:', e);
                    entries = [];
                    goals = {};
                    darkMode = false;
                }
                
                // بارگذاری تنظیمات از localStorage
                try {
                    const storedCurrency = localStorage.getItem('incomeCurrency');
                    const storedTheme = localStorage.getItem('incomeTheme');
                    
                    currency = storedCurrency || 'dollar';
                    theme = storedTheme || 'gray';
                } catch (e) {
                    console.error('Error loading settings:', e);
                    currency = 'dollar';
                    theme = 'gray';
                }
                
                // تنظیم تاریخ شمسی جاری برای گزارشات
                setCurrentJalaliDate();
                
                // اعمال حالت دارک
                if (darkMode) {
                    document.body.classList.add('dark-mode');
                }
                
                // به‌روزرسانی UI
                updateEntriesList();
                updateTotal();
                
                // تنظیم تاریخ امروز
                setTodayDate();
                
                // مقداردهی اولیه date picker
                initDatePicker();
                
                // تنظیم واحد پول
                if (currencySelect) {
                    currencySelect.value = currency;
                }
                updateAppIcon();
                
                // تنظیم تم
                setTheme(theme);
                
                // مقداردهی اولیه تقویم
                generateTwoMonthCalendar();
                
                // مقداردهی اولیه ویژگی‌های جدید
                initHamburgerMenu();
                initWelcomeMessage();
                initSwipeForCalendar(); // فعال کردن سوایپ برای تقویم
                
                // تنظیم وضعیت حالت دارک
                updateDarkModeToggle();
                
                // Set up event listeners for tabs
                tabs.forEach(tab => {
                    tab.addEventListener('click', function() {
                        const tabId = this.getAttribute('data-tab');
                        
                        // Remove active class from all tabs and contents
                        tabs.forEach(t => t.classList.remove('active'));
                        tabContents.forEach(c => c.classList.remove('active'));
                        
                        // Add active class to current tab and content
                        this.classList.add('active');
                        document.getElementById(`${tabId}-tab`).classList.add('active');
                        
                        // Update calendar if calendar tab is selected
                        if (tabId === 'calendar') {
                            generateTwoMonthCalendar();
                        }
                    });
                });
                
                // Set up event listeners for report types
                reportTypes.forEach(type => {
                    type.addEventListener('click', function() {
                        const reportType = this.getAttribute('data-type');
                        
                        // Remove active class from all report types
                        reportTypes.forEach(t => t.classList.remove('active'));
                        
                        // Add active class to current report type
                        this.classList.add('active');
                        
                        // Show the corresponding report
                        if (reportType === 'monthly') {
                            monthlyReport.style.display = 'block';
                            yearlyReport.style.display = 'none';
                            updateReports(); // Ensure data is updated
                        } else {
                            monthlyReport.style.display = 'none';
                            yearlyReport.style.display = 'block';
                            updateYearlyChart();
                        }
                    });
                });
            }
            
            // Initialize date picker
            function initDatePicker() {
                // Populate years (1400 to 1410)
                yearSelect.innerHTML = '';
                for (let year = 1400; year <= 1410; year++) {
                    const option = document.createElement('option');
                    option.value = year;
                    option.textContent = year;
                    if (year === selectedYear) {
                        option.selected = true;
                    }
                    yearSelect.appendChild(option);
                }
                
                // Populate months
                monthSelect.innerHTML = '';
                for (let month = 1; month <= 12; month++) {
                    const option = document.createElement('option');
                    option.value = month;
                    option.textContent = persianMonths[month - 1];
                    if (month === selectedMonth) {
                        option.selected = true;
                    }
                    monthSelect.appendChild(option);
                }
                
                // Populate days based on selected month and year
                updateDays();
            }
            
            // Update days based on selected month and year
            function updateDays() {
                const year = parseInt(yearSelect.value);
                const month = parseInt(monthSelect.value);
                
                // Determine days in month (leap-year aware)
                const daysInMonth = Jalali.daysInMonth(year, month);
                
                // Populate days
                daySelect.innerHTML = '';
                for (let day = 1; day <= daysInMonth; day++) {
                    const option = document.createElement('option');
                    option.value = day;
                    option.textContent = day;
                    if (day === selectedDay) {
                        option.selected = true;
                    }
                    daySelect.appendChild(option);
                }
                // keep the chosen day valid when switching to a shorter month
                if (selectedDay > daysInMonth) {
                    daySelect.value = daysInMonth;
                }
            }
            
            // Set today's date
            function setTodayDate() {
                const today = new Date();
                const jalaliDate = dateToJalaliString(today);
                const [year, month, day] = jalaliDate.split('/').map(Number);
                
                selectedYear = year;
                selectedMonth = month;
                selectedDay = day;
                calendarYear = year;
                calendarMonth = month;
                
                if (dateInput) {
                    dateInput.value = jalaliDate;
                }
                updateDatePickerSelection();
            }
            
            // Update date picker selection
            function updateDatePickerSelection() {
                if (yearSelect) yearSelect.value = selectedYear;
                if (monthSelect) monthSelect.value = selectedMonth;
                updateDays();
                if (daySelect) daySelect.value = selectedDay;
            }
            
            // Update app icon based on currency
            function updateAppIcon() {
                if (appIcon) {
                    appIcon.textContent = currency === 'toman' ? 'T' : '$';
                }
            }
            
            // Add a new entry
            function addEntry() {
                const date = `${selectedYear}/${String(selectedMonth).padStart(2, '0')}/${String(selectedDay).padStart(2, '0')}`;
                const amountValue = amountInput ? amountInput.value : '';
                const amount = parseAmount(amountValue);
                
                // اعتبارسنجی
                if (!date || isNaN(amount) || amount <= 0) {
                    showNotification('خطا', 'لطفاً تاریخ و مبلغ معتبر وارد کنید', 'warning');
                    return;
                }
                
                const newEntry = {
                    id: Date.now(),
                    date: date,
                    amount: amount,
                    currency: currency
                };
                
                // اضافه کردن entry جدید به ابتدای آرایه
                entries.unshift(newEntry);
                
                // ذخیره در localStorage
                saveEntries();
                
                // به‌روزرسانی UI
                updateEntriesList();
                updateTotal();
                refreshDerivedViews();
                
                // بررسی رکوردها با entries قبلی
                checkRecords(newEntry);
                
                // ریست فرم
                if (amountInput) {
                    amountInput.value = '';
                    amountInput.focus();
                }
            }
            
            // Delete an entry
            function deleteEntry(id) {
                entries = entries.filter(entry => entry.id !== id);
                saveEntries();
                updateEntriesList();
                updateTotal();
                refreshDerivedViews();
            }
            
            // Refresh everything that depends on entries; hidden modals refresh when opened
            function refreshDerivedViews() {
                updateReports();
                generateTwoMonthCalendar();
                if (goalsModal && goalsModal.style.display === 'flex') updateGoals();
                if (reportsModal && reportsModal.style.display === 'flex' && chartInstance &&
                    document.getElementById('yearly-report').style.display !== 'none') updateYearlyChart();
            }
            
            // Update the entries list in the UI - نمایش تمام داده‌ها به صورت اسکرول
            function updateEntriesList() {
                const entriesList = document.getElementById('entries-list');
                const emptyState = document.getElementById('empty-state');
                
                if (!entriesList) return;
                
                // پاک کردن محتوای فعلی
                entriesList.innerHTML = '';
                
                if (entries.length === 0) {
                    if (emptyState) {
                        emptyState.style.display = 'block';
                        entriesList.appendChild(emptyState);
                    }
                    return;
                }
                
                // مخفی کردن emptyState اگر entries وجود دارد
                if (emptyState) {
                    emptyState.style.display = 'none';
                }
                
                // نمایش تمام داده‌ها (جدیدترین تاریخ اول)
                const sortedEntries = [...entries].sort((a, b) =>
                    (Jalali.sortKey(b.date) - Jalali.sortKey(a.date)) || (b.id - a.id));
                const fragment = document.createDocumentFragment();
                sortedEntries.forEach(entry => {
                    const entryElement = document.createElement('div');
                    entryElement.className = 'entry-item';
                    
                    // تبدیل ارز برای نمایش
                    const displayAmount = convertToCurrentCurrency(entry.amount, entry.currency);
                    
                    entryElement.innerHTML = `
                        <div class="entry-date">${entry.date}</div>
                        <div class="entry-amount">${formatCurrency(displayAmount)}</div>
                        <button class="delete-btn" data-id="${entry.id}" aria-label="حذف">
                            <i class="fas fa-trash"></i>
                        </button>
                    `;
                    fragment.appendChild(entryElement);
                });
                entriesList.appendChild(fragment);
            }
            
            // Update the total amount
            function updateTotal() {
                // محاسبه مجموع با تبدیل ارز
                const total = entries.reduce((sum, entry) => {
                    let amount = convertToCurrentCurrency(entry.amount, entry.currency);
                    return sum + amount;
                }, 0);
                
                if (totalAmount) {
                    totalAmount.textContent = formatCurrency(total);
                }
            }
            
            // Update reports - با محدودیت نمایش 5 داده و مرتب‌سازی از جدیدترین تاریخ
            function updateReports() {
                if (currentMonthReport) {
                    currentMonthReport.textContent = `${persianMonths[viewMonth - 1]} ${viewYear}`;
                }
                
                // Filter entries for current month
                const currentMonthEntries = entries.filter(entry => {
                    const [entryYear, entryMonth] = entry.date.split('/').map(Number);
                    return entryMonth === viewMonth && 
                           entryYear === viewYear;
                });
                
                // مرتب‌سازی از جدیدترین تاریخ
                currentMonthEntries.sort((a, b) => {
                    return (Jalali.sortKey(b.date) - Jalali.sortKey(a.date)) || (b.id - a.id); // newest first
                });
                
                // محدود کردن نمایش به 5 داده
                const displayEntries = currentMonthEntries.slice(0, 5);
                
                if (!reportsList) return;
                
                if (displayEntries.length === 0) {
                    reportsList.innerHTML = `
                        <div class="empty-state">
                            <i class="fas fa-chart-bar"></i>
                            <p>داده‌ای برای نمایش وجود ندارد</p>
                        </div>
                    `;
                    if (monthTotal) {
                        monthTotal.textContent = `جمع ماه: ${formatCurrency(0)}`;
                    }
                    if (monthComparison) {
                        monthComparison.innerHTML = '';
                        monthComparison.classList.remove('show');
                    }
                    return;
                }
                
                reportsList.innerHTML = '';
                
                displayEntries.forEach(entry => {
                    const reportItem = document.createElement('div');
                    reportItem.className = 'report-item';
                    
                    // تبدیل ارز برای نمایش
                    const displayAmount = convertToCurrentCurrency(entry.amount, entry.currency);
                    
                    reportItem.innerHTML = `
                        <div class="report-date">${entry.date}</div>
                        <div class="report-amount">${formatCurrency(displayAmount)}</div>
                    `;
                    reportsList.appendChild(reportItem);
                });
                
                // Calculate total based on current currency
                let totalAmount = currentMonthEntries.reduce((sum, entry) => {
                    let amount = convertToCurrentCurrency(entry.amount, entry.currency);
                    return sum + amount;
                }, 0);
                
                if (monthTotal) {
                    monthTotal.textContent = `جمع ماه: ${formatCurrency(totalAmount)}`;
                }
                
                // Update month comparison
                if (monthComparison) {
                    const changePercent = calculateMonthComparison();
                    if (changePercent !== null) {
                        const isPositive = changePercent >= 0;
                        const absPercent = Math.abs(changePercent).toFixed(1);
                        const comparisonText = isPositive ? 
                            `نسبت به ماه قبل ${absPercent}% بیشتر درآمد داشتی` : 
                            `نسبت به ماه قبل ${absPercent}% کمتر درآمد داشتی`;
                        
                        monthComparison.textContent = comparisonText;
                        monthComparison.className = `comparison-container ${isPositive ? 'comparison-positive' : 'comparison-negative'} show`;
                    } else {
                        monthComparison.innerHTML = '';
                        monthComparison.classList.remove('show');
                    }
                }
            }
            
            // Update yearly chart
            function updateYearlyChart() {
                if (currentYear) {
                    currentYear.textContent = `سال ${viewYear}`;
                }
                
                // Filter entries for current year
                const yearlyData = Array(12).fill(0);
                
                entries.forEach(entry => {
                    const [entryYear, entryMonth] = entry.date.split('/').map(Number);
                    
                    if (entryYear === viewYear) {
                        let amount = convertToCurrentCurrency(entry.amount, entry.currency);
                        yearlyData[entryMonth - 1] += amount;
                    }
                });
                
                // محاسبه میانگین ماهانه به صورت عدد صحیح
                const currentJalaliYear = Jalali.toJalali(new Date().getFullYear(), new Date().getMonth() + 1, new Date().getDate());
                const monthsCounted = viewYear === currentJalaliYear[0] ? currentJalaliYear[1] : 12;
                const monthlyAverage = Math.round(yearlyData.reduce((sum, amount) => sum + amount, 0) / monthsCounted);
                
                // Create chart
                const ctx = yearlyChart ? yearlyChart.getContext('2d') : null;
                if (!ctx) return;
                
                // Destroy previous chart instance if exists
                if (chartInstance) {
                    chartInstance.destroy();
                }
                
                chartInstance = new Chart(ctx, {
                    type: 'line',
                    data: {
                        labels: persianMonths,
                        datasets: [{
                            label: 'درآمد ماهانه',
                            data: yearlyData,
                            backgroundColor: 'rgba(255, 112, 67, 0.2)',
                            borderColor: 'rgba(255, 112, 67, 1)',
                            borderWidth: 2,
                            pointBackgroundColor: 'rgba(255, 112, 67, 1)',
                            pointBorderColor: '#fff',
                            pointBorderWidth: 2,
                            pointRadius: 6,
                            tension: 0.3,
                            fill: true
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        scales: {
                            y: {
                                beginAtZero: true,
                                ticks: {
                                    callback: function(value) {
                                        return formatCurrency(value);
                                    }
                                }
                            }
                        },
                        plugins: {
                            legend: {
                                display: false
                            },
                            tooltip: {
                                callbacks: {
                                    label: function(context) {
                                        const value = context.parsed.y;
                                        return formatCurrency(value);
                                    }
                                }
                            }
                        }
                    }
                });
                
                // نمایش میانگین ماهانه
                const averageElement = document.getElementById('yearly-average');
                if (!averageElement) {
                    // ایجاد المان اگر وجود ندارد
                    const averageDiv = document.createElement('div');
                    averageDiv.className = 'yearly-average';
                    averageDiv.id = 'yearly-average';
                    yearlyReport.appendChild(averageDiv);
                }
                
                document.getElementById('yearly-average').textContent = 
                    `میانگین درآمد ماهانه: ${formatCurrency(monthlyAverage)}`;
            }
            
            // Set theme
            function setTheme(themeName) {
                const root = document.documentElement;
                
                switch(themeName) {
                    case 'orange':
                        root.style.setProperty('--primary-color', '#FF7043');
                        root.style.setProperty('--secondary-color', '#FF8A65');
                        break;
                    case 'purple':
                        root.style.setProperty('--primary-color', '#6A1B9A');
                        root.style.setProperty('--secondary-color', '#8E24AA');
                        break;
                    case 'turquoise':
                        root.style.setProperty('--primary-color', '#00ACC1');
                        root.style.setProperty('--secondary-color', '#26C6DA');
                        break;
                    case 'green':
                        root.style.setProperty('--primary-color', '#4CAF50');
                        root.style.setProperty('--secondary-color', '#8BC34A');
                        break;
                    case 'blue':
                        root.style.setProperty('--primary-color', '#2196F3');
                        root.style.setProperty('--secondary-color', '#03A9F4');
                        break;
                    case 'brown':
                        root.style.setProperty('--primary-color', '#795548');
                        root.style.setProperty('--secondary-color', '#8D6E63');
                        break;
                    case 'gray':
                        root.style.setProperty('--primary-color', '#607D8B');
                        root.style.setProperty('--secondary-color', '#78909C');
                        break;
                    case 'red':
                        root.style.setProperty('--primary-color', '#F44336');
                        root.style.setProperty('--secondary-color', '#EF5350');
                        break;
                    case 'lime':
                        root.style.setProperty('--primary-color', '#8BC34A');
                        root.style.setProperty('--secondary-color', '#CDDC39');
                        break;
                }
                
                // Update active theme in options
                themeOptions.forEach(option => {
                    if (option.getAttribute('data-theme') === themeName) {
                        option.classList.add('active');
                    } else {
                        option.classList.remove('active');
                    }
                });
            }
            
            // Save entries to localStorage
            function saveEntries() {
                try {
                    localStorage.setItem('incomeEntries', JSON.stringify(entries));
                } catch (e) {
                    console.error('Error saving entries:', e);
                }
            }
            
            // Event listeners
            if (entriesList) {
                entriesList.addEventListener('click', function(e) {
                    const button = e.target.closest('.delete-btn');
                    if (!button) return;
                    const id = parseInt(button.getAttribute('data-id'));
                    if (!isNaN(id)) deleteEntry(id);
                });
            }
            
            if (todayBtn) {
                todayBtn.addEventListener('click', setTodayDate);
            }
            
            if (addBtn) {
                addBtn.addEventListener('click', addEntry);
            }
            
            if (amountInput) {
                amountInput.addEventListener('keypress', function(e) {
                    if (e.key === 'Enter') {
                        addEntry();
                    }
                });
            }
            
            // Date picker functionality
            if (dateInput) {
                dateInput.addEventListener('click', function() {
                    if (datePickerModal) {
                        datePickerModal.style.display = 'flex';
                    }
                });
            }
            
            if (closeDatePicker) {
                closeDatePicker.addEventListener('click', function() {
                    if (datePickerModal) {
                        datePickerModal.style.display = 'none';
                    }
                });
            }
            
            if (cancelDatePicker) {
                cancelDatePicker.addEventListener('click', function() {
                    if (datePickerModal) {
                        datePickerModal.style.display = 'none';
                    }
                });
            }
            
            if (confirmDatePicker) {
                confirmDatePicker.addEventListener('click', function() {
                    selectedYear = parseInt(yearSelect.value);
                    selectedMonth = parseInt(monthSelect.value);
                    selectedDay = parseInt(daySelect.value);
                    
                    if (dateInput) {
                        dateInput.value = `${selectedYear}/${String(selectedMonth).padStart(2, '0')}/${String(selectedDay).padStart(2, '0')}`;
                    }
                    if (datePickerModal) {
                        datePickerModal.style.display = 'none';
                    }
                });
            }
            
            // Update days when year or month changes
            if (yearSelect) {
                yearSelect.addEventListener('change', updateDays);
            }
            
            if (monthSelect) {
                monthSelect.addEventListener('change', updateDays);
            }
            
            // Reports navigation
            if (prevMonthReport) {
                prevMonthReport.addEventListener('click', function() {
                    viewMonth--;
                    if (viewMonth < 1) {
                        viewMonth = 12;
                        viewYear--;
                    }
                    updateReports();
                });
            }
            
            if (nextMonthReport) {
                nextMonthReport.addEventListener('click', function() {
                    viewMonth++;
                    if (viewMonth > 12) {
                        viewMonth = 1;
                        viewYear++;
                    }
                    updateReports();
                });
            }
            
            // Yearly reports navigation
            if (prevYear) {
                prevYear.addEventListener('click', function() {
                    viewYear--;
                    updateYearlyChart();
                });
            }
            
            if (nextYear) {
                nextYear.addEventListener('click', function() {
                    viewYear++;
                    updateYearlyChart();
                });
            }
            
            // Goals navigation
            if (prevGoalMonth) {
                prevGoalMonth.addEventListener('click', function() {
                    viewMonth--;
                    if (viewMonth < 1) {
                        viewMonth = 12;
                        viewYear--;
                    }
                    updateGoals();
                });
            }
            
            if (nextGoalMonth) {
                nextGoalMonth.addEventListener('click', function() {
                    viewMonth++;
                    if (viewMonth > 12) {
                        viewMonth = 1;
                        viewYear++;
                    }
                    updateGoals();
                });
            }
            
            // Goal editing
            if (goalEditBtn) {
                goalEditBtn.addEventListener('click', function() {
                    goalInputContainer.classList.add('active');
                    goalInput.focus();
                    
                    // پر کردن مقدار فعلی اگر هدف وجود دارد
                    const goalKey = `${viewYear}-${viewMonth}`;
                    const goal = goals[goalKey];
                    if (goal) {
                        goalInput.value = goal.amount;
                    }
                });
            }
            
            if (goalSaveBtn) {
                goalSaveBtn.addEventListener('click', saveGoal);
            }
            
            if (goalCancelBtn) {
                goalCancelBtn.addEventListener('click', function() {
                    goalInputContainer.classList.remove('active');
                    goalInput.value = '';
                });
            }
            
            if (goalInput) {
                goalInput.addEventListener('keypress', function(e) {
                    if (e.key === 'Enter') {
                        saveGoal();
                    }
                });
            }
            
            // Currency change
            if (currencySelect) {
                currencySelect.addEventListener('change', function() {
                    currency = this.value;
                    safeSet('incomeCurrency', currency);
                    updateAppIcon();
                    updateEntriesList();
                    updateTotal();
                    updateReports();
                    updateGoals();
                    if (chartInstance) {
                        updateYearlyChart();
                    }
                });
            }
            
            // Dark mode toggle
            if (darkModeToggle) {
                darkModeToggle.addEventListener('change', toggleDarkMode);
            }
            
            // Settings modal
            if (closeSettings) {
                closeSettings.addEventListener('click', function() {
                    if (settingsModal) {
                        settingsModal.style.display = 'none';
                    }
                });
            }
            
            // Reports modal
            if (closeReports) {
                closeReports.addEventListener('click', function() {
                    if (reportsModal) {
                        reportsModal.style.display = 'none';
                    }
                });
            }
            
            // Goals modal
            if (closeGoals) {
                closeGoals.addEventListener('click', function() {
                    if (goalsModal) {
                        goalsModal.style.display = 'none';
                    }
                });
            }
            
            // Export modal
            if (closeExport) {
                closeExport.addEventListener('click', function() {
                    if (exportModal) {
                        exportModal.style.display = 'none';
                    }
                });
            }
            
            // Export button
            if (exportBtn) {
                exportBtn.addEventListener('click', exportToExcel);
            }
            
            // Theme selection
            themeOptions.forEach(option => {
                option.addEventListener('click', function() {
                    const themeName = this.getAttribute('data-theme');
                    theme = themeName;
                    setTheme(themeName);
                    safeSet('incomeTheme', themeName);
                });
            });
            
            // The side-menu and swipe handlers are defined at top level and call these;
            // they used to throw "updateReports is not defined" when Reports was opened from the menu.
            Object.assign(window, { updateReports, updateYearlyChart });

            // Initialize the app
            initApp();
        });
    