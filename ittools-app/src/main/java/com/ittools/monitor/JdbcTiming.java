package com.ittools.monitor;

import org.aopalliance.intercept.MethodInterceptor;
import org.springframework.aop.framework.ProxyFactory;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Includes pool waiting and result mapping for Spring JDBC operations. */
@Component
public class JdbcTiming implements BeanPostProcessor {
    @Override
    public Object postProcessAfterInitialization(Object bean, String name) {
        if (!(bean instanceof JdbcTemplate)) return bean;
        ProxyFactory proxy = new ProxyFactory(bean);
        proxy.setProxyTargetClass(true);
        proxy.addAdvice((MethodInterceptor) call -> {
            long start = System.nanoTime();
            try {
                return call.proceed();
            } finally {
                PerformanceRecorder.sql(start);
            }
        });
        return proxy.getProxy();
    }
}
