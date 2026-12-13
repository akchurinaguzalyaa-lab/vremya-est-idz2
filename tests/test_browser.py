"""Browser checks against local build or the published HTTPS site. No real data."""
import os, subprocess, time, unittest, urllib.request, urllib.error
from pathlib import Path
from datetime import datetime, timedelta
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
BASE=os.getenv('TEST_BASE_URL','http://127.0.0.1:5173').rstrip('/')+'/'
SMOKE=os.getenv('SMOKE_ONLY')=='1'

def date_in(n):
    return (datetime.now().date()+timedelta(days=n)).isoformat()

class BrowserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server=None
        if not os.getenv('TEST_BASE_URL'):
            subprocess.run(['node','scripts/build.mjs'],cwd=ROOT,check=True)
            cls.server=subprocess.Popen(['node','server.mjs'],cwd=ROOT,env={**os.environ,'SERVE_DIST':'1'},stdout=subprocess.DEVNULL)
            for _ in range(60):
                try:
                    urllib.request.urlopen(BASE,timeout=1).close();break
                except OSError:time.sleep(.15)
            else:cls.server.terminate();raise RuntimeError('Local server did not start')
        cls.pw=sync_playwright().start()
        cls.browser=cls.pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None)
    @classmethod
    def tearDownClass(cls):
        cls.browser.close();cls.pw.stop()
        if cls.server:cls.server.terminate();cls.server.wait(timeout=5)
    def setUp(self):
        self.context=self.browser.new_context(timezone_id='Europe/Moscow',viewport={'width':1366,'height':900})
        self.page=self.context.new_page();self.errors=[];self.failed=[]
        self.page.on('pageerror',lambda e:self.errors.append(str(e)))
        self.page.on('response',lambda r:self.failed.append(r.url) if r.status>=400 and r.request.resource_type in ('script','stylesheet') else None)
    def tearDown(self):
        self.context.close()
    def go(self):
        self.page.goto(BASE,wait_until='networkidle');expect(self.page.locator('#productList .product-item')).to_have_count(4)
    def add(self,name,offset=2):
        p=self.page;p.locator('#addTop').click();p.locator('#productName').fill(name);p.locator('#expiryDate').fill(self.browser_date(offset));p.locator('.save-button').click()
    def browser_date(self,offset):
        return self.page.evaluate('(n)=>{const d=new Date();d.setDate(d.getDate()+n);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")}',offset)
    def card(self,name):return self.page.locator('#productList .product-item').filter(has=self.page.get_by_text(name,exact=True))
    def test_smoke_published_or_local(self):
        self.go();expect(self.page.locator('#totalCount')).to_have_text('4');self.add('Тестовый йогурт',0);expect(self.card('Тестовый йогурт')).to_be_visible();expect(self.card('Тестовый йогурт').locator('.status-badge')).to_have_text('Сегодня');expect(self.page.locator('#totalCount')).to_have_text('5');self.page.reload();expect(self.card('Тестовый йогурт')).to_be_visible();self.assertEqual(self.errors,[]);self.assertEqual(self.failed,[])
    @unittest.skipIf(SMOKE,'extended checks only before deployment')
    def test_validation_cancel_and_boundaries(self):
        self.go();p=self.page;p.locator('#addTop').click();p.locator('#productName').fill('   ');p.locator('.save-button').click();expect(p.locator('#nameError')).to_be_visible();p.locator('#productName').fill('Ошибка даты');p.locator('#expiryDate').fill(self.browser_date(-1));p.locator('.save-button').click();expect(p.locator('#dateError')).to_be_visible();p.keyboard.press('Escape');expect(p.locator('#modalLayer')).to_be_hidden();expect(p.locator('#totalCount')).to_have_text('4');self.add('Граница 3',3);self.add('Граница 4',4);p.locator('[data-filter=soon]').click();expect(self.card('Граница 3')).to_be_visible();expect(self.card('Граница 4')).to_have_count(0);p.locator('[data-filter=later]').click();expect(self.card('Граница 4')).to_be_visible();expect(self.card('Граница 3')).to_have_count(0)
    @unittest.skipIf(SMOKE,'extended checks only before deployment')
    def test_lifecycle_calendar_search_stats(self):
        self.go();p=self.page;self.add('Тестовое молоко',0);p.locator('.week-day').first.click();expect(self.card('Тестовое молоко')).to_be_visible();expect(p.locator('#productList .product-item')).to_have_count(1);p.locator('#clearDay').click();p.locator('#searchInput').fill('Тестовое молоко');expect(p.locator('#productList .product-item')).to_have_count(1);self.card('Тестовое молоко').get_by_role('button',name='Изменить Тестовое молоко').click();p.locator('#productName').fill('Молоко изменено');p.locator('.save-button').click();expect(self.card('Молоко изменено')).to_be_visible();self.card('Молоко изменено').get_by_role('button',name='Использовано: Молоко изменено').click();expect(self.card('Молоко изменено')).to_have_count(0);expect(p.locator('#usedCount')).to_have_text('1');expect(p.locator('#usedPercent')).to_have_text('100%');p.reload();expect(p.locator('#historyList')).to_contain_text('Молоко изменено');p.get_by_role('button',name='Восстановить Молоко изменено').click();expect(self.card('Молоко изменено')).to_be_visible();expect(p.locator('#usedPercent')).to_have_text('—')
    @unittest.skipIf(SMOKE,'extended checks only before deployment')
    def test_xss_and_storage_failure(self):
        self.go()
        p=self.page
        payload='<img src=x onerror=alert(1)>'
        self.add(payload)
        expect(self.card(payload)).to_be_visible()
        expect(p.locator('#productList img')).to_have_count(0)
        p.evaluate('''() => {
            Storage.prototype.setItem = function() {
                throw new Error("simulated quota");
            };
        }''')
        p.locator('#addTop').click()
        p.locator('#productName').fill('Не сохранится')
        p.locator('.save-button').click()
        expect(p.locator('#saveError')).to_be_visible()
        expect(p.locator('#modalLayer')).to_be_visible()
        expect(p.locator('#totalCount')).to_have_text('5')
        self.assertEqual(self.errors,[])
    @unittest.skipIf(SMOKE,'extended checks only before deployment')
    def test_corrupted_storage_preserved(self):
        self.go();p=self.page;p.evaluate('localStorage.setItem("vremya-est-products-v1", "{broken")');p.reload();expect(p.locator('#storageNotice')).to_be_visible();self.assertEqual(p.evaluate('localStorage.getItem("vremya-est-products-v1")'),'{broken');p.locator('#addTop').click();p.locator('#productName').fill('Нельзя перезаписать');p.locator('.save-button').click();expect(p.locator('#saveError')).to_be_visible();self.assertEqual(p.evaluate('localStorage.getItem("vremya-est-products-v1")'),'{broken')
    @unittest.skipIf(SMOKE,'extended checks only before deployment')
    def test_mobile_and_keyboard(self):
        self.page.set_viewport_size({'width':320,'height':700});self.go();p=self.page;self.assertTrue(p.evaluate('document.documentElement.scrollWidth <= innerWidth'));p.locator('#addTop').focus();p.keyboard.press('Enter');expect(p.locator('#productName')).to_be_focused();p.keyboard.press('Escape');expect(p.locator('#addTop')).to_be_focused();self.add('Мобильная запись',1);expect(self.card('Мобильная запись')).to_be_visible();self.assertTrue(p.evaluate('document.documentElement.scrollWidth <= innerWidth'))
    @unittest.skipIf(SMOKE,'extended checks only before deployment')
    def test_browser_context_isolation(self):
        self.go();self.add('Локальная запись',1);other=self.browser.new_context();p=other.new_page();p.goto(BASE);expect(p.locator('#productList .product-item')).to_have_count(4);expect(p.get_by_text('Локальная запись',exact=True)).to_have_count(0);other.close()
    @unittest.skipIf(SMOKE or bool(os.getenv('TEST_BASE_URL')),'local server only')
    def test_server_restricts_private_paths(self):
        for path in ['.git/config','package.json','README.md','tests/model.test.mjs','.env','%2e%2e/.git/config']:
            with self.assertRaises(urllib.error.HTTPError) as e:urllib.request.urlopen(BASE+path)
            self.assertEqual(e.exception.code,404)

if __name__=='__main__':unittest.main()
