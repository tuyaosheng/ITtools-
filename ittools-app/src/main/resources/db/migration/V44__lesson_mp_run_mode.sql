-- 图形化编程默认运行方式（这堂课）：HARDWARE = 有实物（上传到板子），SIM = 没有实物（模拟运行），空 = 跟系统设置
ALTER TABLE lesson ADD COLUMN mp_run_mode VARCHAR(10);
