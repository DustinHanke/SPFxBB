import {test,expect} from '@playwright/test';
test('inbox follows real simulated replies, marks them and retains read status',async({page})=>{
 await page.goto('/?lang=en#bb/1/12');await page.getByRole('button',{name:'Follow',exact:true}).click();
 await page.getByRole('link',{name:'Inbox',exact:true}).click();await expect(page.getByRole('heading',{name:'Notification inbox'})).toBeVisible();
 await expect(page.getByText('Followed topic',{exact:true}).first()).toBeVisible();await page.getByRole('button',{name:'Mark visible as read'}).click();await expect(page.getByText('No matching recent notifications.')).toBeVisible();await page.reload();await expect(page.getByText('No matching recent notifications.')).toBeVisible();await page.getByLabel('Inbox filter').selectOption('all');await expect(page.getByText('Followed topic',{exact:true}).first()).toBeVisible();
});
test('explore and contributor filters show recent source context',async({page})=>{
 await page.goto('/?lang=en#bb/explore');await expect(page.getByText('Most discussed recently')).toBeVisible();await expect(page.getByText('Questions without an accepted answer')).toBeVisible();await page.getByRole('link',{name:'People',exact:true}).click();await expect(page.getByLabel('Contribution forum')).toBeVisible();await page.getByLabel('Recognition filter').selectOption('guides');await expect(page.getByRole('heading',{name:'Active contributors'})).toBeVisible();
});
